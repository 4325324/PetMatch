"""Servidor local opcional para búsquedas nuevas; la clave nunca llega al navegador."""
import json
import os
import time
import threading
import mimetypes
import hashlib
from urllib.request import Request, urlopen
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from update_prices import shopping
from breed_sources import key_status, lookup_all
from listing_sources import search_publications, search_publication_pages, search_all_sources
from social_sources import search_social
from concurrent.futures import ThreadPoolExecutor
from build_knowledge import ensure_snapshot

ROOT = Path(__file__).resolve().parent.parent
KEY = os.environ.get("SERPAPI_KEY", "").strip()
APIFY_TOKEN = os.environ.get("APIFY_TOKEN", "").strip()
social_lock = threading.Lock()
social_cache = {}
PORT = 8000
ORIGINS = {f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}"}
last_request = 0.0
search_lock = threading.Lock()
listing_lock = threading.Lock()
breed_lock = threading.Lock()
hero_lock = threading.Lock()
HERO_URL = 'https://upload.wikimedia.org/wikipedia/commons/1/12/Golden_Retriever_lying_on_the_grass.jpg'
HERO_SHA1 = '81b2299355f3e681485223d59b5e0a43bce18933'
HERO_CACHE = ROOT / 'data' / 'hero-dog.jpg'
mimetypes.add_type('text/javascript', '.mjs')

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def setup(self):
        self.request.settimeout(45)
        super().setup()

    def allowed_static(self):
        p = urlsplit(self.path).path
        return p in ("/", "/index.html", "/data/prices.json", "/data/knowledge.json", "/data/open-registry.json", "/assets/petmatch-icon.svg") or (
            p.startswith(("/js/", "/css/", "/tests/")) and
            "%" not in p and ".." not in p and "\\" not in p and
            Path(p).suffix in (".mjs", ".js", ".css", ".html")
        )

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/assets/hero-dog.jpg":
            return self.hero_photo()
        if path == "/api/breed-sources/health":
            return self.respond(200, {"providers": key_status()})
        if path == "/api/health":
            return self.respond(200, {"status": "ok", "key_configured": bool(KEY), "apify_configured": bool(APIFY_TOKEN)})
        if not self.allowed_static():
            self.send_error(404)
            return
        super().do_GET()

    def hero_photo(self):
        # Fixed licensed asset only; no arbitrary URL proxy.
        try:
            with hero_lock:
                body = HERO_CACHE.read_bytes() if HERO_CACHE.is_file() else b""
                if hashlib.sha1(body).hexdigest() != HERO_SHA1:
                    req = Request(HERO_URL, headers={"User-Agent":"PetMatch/2.0 (educational local application)", "Accept":"image/jpeg"})
                    with urlopen(req, timeout=8) as response:
                        body = response.read(500001)
                    if len(body) > 500000 or hashlib.sha1(body).hexdigest() != HERO_SHA1:
                        raise ValueError("Invalid hero photo")
                    HERO_CACHE.parent.mkdir(parents=True, exist_ok=True)
                    HERO_CACHE.write_bytes(body)
        except (OSError, ValueError):
            self.send_error(503, "Hero photo unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Cache-Control", "public, max-age=86400")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self):
        if not self.allowed_static():
            self.send_error(404)
            return
        super().do_HEAD()

    def respond(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        global last_request
        path = urlsplit(self.path).path
        if path == "/api/listings":
            return self.listings()
        if path == "/api/social":
            return self.listings(social=True)
        if path == "/api/breed-sources":
            return self.breed_sources()
        if path != "/api/prices":
            return self.respond(404, {"error": "Ruta no disponible"})
        if self.headers.get("Origin") not in ORIGINS or self.headers.get("X-PetMatch") != "prices":
            return self.respond(403, {"error": "Consulta local no autorizada"})
        if not KEY:
            return self.respond(503, {"error": "Falta configurar SERPAPI_KEY en la terminal."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2048:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            query = data.get("query") if isinstance(data, dict) else None
            country = data.get("country", "mx") if isinstance(data, dict) else None
            if country not in ("mx","ar","br","cl","co","us","ca"):
                raise ValueError("Mercado no admitido")
            city, state = data.get("city", ""), data.get("state", "")
            if any(not isinstance(v, str) or len(v) > 100 for v in (city, state)):
                raise ValueError("Ubicación inválida")
            if bool(city.strip()) != bool(state.strip()):
                raise ValueError("Indica ciudad y estado")
            if not isinstance(query, str) or not 3 <= len(query.strip()) <= 180:
                raise ValueError()
        except (ValueError, TypeError):
            return self.respond(400, {"error": "Búsqueda inválida."})
        if not search_lock.acquire(blocking=False):
            return self.respond(429, {"error": "Ya hay una consulta en curso."})
        try:
            if time.monotonic() - last_request < 2:
                return self.respond(429, {"error": "Espera unos segundos antes de consultar de nuevo."})
            last_request = time.monotonic()
            try:
                offers = shopping(query.strip(), KEY, fresh=True, country=country, city=city.strip(), state=state.strip())
            except Exception:
                return self.respond(502, {"error": "No se pudo consultar el proveedor; revisa conexión, clave y cuota."})
            return self.respond(200, {"offers": offers})
        finally:
            search_lock.release()

    def listings(self, social=False):
        global last_request
        if self.headers.get("Origin") not in ORIGINS or self.headers.get("X-PetMatch") != "listings":
            return self.respond(403, {"error": "Consulta local no autorizada"})
        if social and not APIFY_TOKEN:
            return self.respond(503, {"error": "Apify: configura APIFY_TOKEN en PowerShell."})
        if not social and not KEY:
            return self.respond(503, {"error": "Configura SERPAPI_KEY para buscar publicaciones."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2048:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError()
            breed, place, country, mode = [data.get(k) for k in ("breed", "place", "country", "mode")]
            if not isinstance(breed, str) or not 2 <= len(breed.strip()) <= 100 or not isinstance(place, str) or len(place) > 100:
                raise ValueError()
            if country not in ("mx","ar","bo","br","cl","co","cr","cu","ec","sv","gt","ht","hn","ni","pa","py","pe","do","uy","ve","us","ca","ag","bs","bb","bz","dm","gd","gy","jm","kn","lc","vc","sr","tt") or mode not in ("sale","adoption","both"):
                raise ValueError()
            city, state = data.get("city", ""), data.get("state", "")
            if any(not isinstance(x, str) or len(x)>100 for x in (city,state)):
                raise ValueError()
            if city or state:
                place = ", ".join(x.strip() for x in (city,state) if x.strip())
            aliases = data.get("aliases", [])
            if not isinstance(aliases,list) or len(aliases)>2 or any(not isinstance(a,str) or not 2<=len(a.strip())<=100 for a in aliases):
                raise ValueError()
            start = data.get("start", 0)
            if type(start) is not int or not 0 <= start <= 200:
                raise ValueError()
            offsets = data.get("offsets", {"sale":0,"adoption":0}) if mode == "both" else {mode:start}
            if not isinstance(offsets,dict) or not offsets or any(k not in ("sale","adoption") or type(v) is not int or not 0<=v<=200 for k,v in offsets.items()):
                raise ValueError()
        except (ValueError, TypeError):
            return self.respond(400, {"error": "Consulta inválida. Revisa la raza, ubicación y tipo de anuncio."})
        if social:
            cache_key = (breed.strip().casefold(), tuple(aliases), city.strip().casefold(), state.strip().casefold(), country, mode)
            if not social_lock.acquire(blocking=False):
                return self.respond(429, {"error": "Apify: ya hay una búsqueda en curso; consulta el resultado antes de repetir."})
            try:
                now = time.monotonic()
                cached = social_cache.get(cache_key)
                if cached and now - cached[0] < 600:
                    return self.respond(200, cached[1])
                try:
                    result = search_social(breed.strip(), aliases, city.strip(), state.strip(), country, mode, APIFY_TOKEN)
                    print("Facebook / Apify: "+str(result["received"])+" recibidas; "+str(result["normalized"])+" publicaciones con enlace y texto.", flush=True)
                except ValueError as exc:
                    print(str(exc), flush=True)
                    return self.respond(502, {"error": str(exc)})
                except Exception as exc:
                    print("Apify: "+type(exc).__name__, flush=True)
                    return self.respond(502, {"error": "Apify: no se pudo completar la consulta."})
                if len(social_cache) >= 32:
                    social_cache.clear()
                social_cache[cache_key] = (time.monotonic(), result)
                return self.respond(200, result)
            finally:
                social_lock.release()
        if not listing_lock.acquire(timeout=25):
            return self.respond(429, {"error": "La consulta anterior sigue activa. Vuelve a buscar en unos segundos."})
        try:
            nationwide = country == "mx" and not city.strip() and not state.strip() and not place.strip()
            def query_kind(kind, offset):
                return search_all_sources(breed.strip(), place.strip(), country, kind, KEY, city.strip(), state.strip(), offset, [a.strip() for a in aliases])
            if mode != "both":
                try:
                    result = query_kind(mode, start)
                except ValueError as exc:
                    return self.respond(502, {"error": str(exc)})
                return self.respond(200, result)
            results, next_offsets, errors = [], {}, []
            successes = 0
            with ThreadPoolExecutor(max_workers=2) as pool:
                jobs = {kind:pool.submit(query_kind,kind,offsets[kind]) for kind in ("sale","adoption") if kind in offsets}
                for kind, job in jobs.items():
                    try:
                        data = job.result()
                        successes += 1
                        results.extend({**row, "_mode":kind} for row in data["results"])
                        nxt = data.get("next_start")
                        if type(nxt) is int and offsets[kind] < nxt <= 200:
                            next_offsets[kind] = nxt
                        if data.get("errors"):
                            errors.extend(kind + ": " + reason for reason in data["errors"])
                    except ValueError as exc:
                        errors.append(kind + ": " + str(exc))
                    except Exception:
                        errors.append(kind + ": Error de consulta")
            if not successes:
                return self.respond(502, {"error": "; ".join(errors) or "No se pudieron consultar las publicaciones."})
            return self.respond(200, {"results":results,"next_offsets":next_offsets,"errors":errors})

        finally:
            listing_lock.release()

    def breed_sources(self):
        if self.headers.get("Origin") not in ORIGINS or self.headers.get("X-PetMatch") != "breed-sources":
            return self.respond(403, {"error": "Consulta local no autorizada"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 1024:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            name = data.get("name") if isinstance(data, dict) else None
            providers = data.get("providers", ["dog", "ninjas"]) if isinstance(data, dict) else None
            aliases = data.get("aliases", []) if isinstance(data, dict) else None
            if not isinstance(aliases, list) or len(aliases) > 2 or any(not isinstance(a, str) or not 2 <= len(a.strip()) <= 100 for a in aliases):
                raise ValueError()
            if not isinstance(providers, list) or not providers or len(providers) > 2 or any(not isinstance(p, str) or p not in ("dog", "ninjas") for p in providers) or len(set(providers)) != len(providers):
                raise ValueError()
            if not isinstance(name, str) or not 2 <= len(name.strip()) <= 100:
                raise ValueError()
        except (ValueError, TypeError):
            return self.respond(400, {"error": "Raza inválida"})
        if not breed_lock.acquire(blocking=False):
            return self.respond(429, {"error": "Ya se están consultando fuentes"})
        try:
            return self.respond(200, {"providers": lookup_all(name.strip(), providers, [a.strip() for a in aliases])})
        finally:
            breed_lock.release()

if __name__ == "__main__":
    ensure_snapshot()
    print("PetMatch local: http://127.0.0.1:8000")
    print("Búsquedas de precios: " + ("clave configurada" if KEY else "sin clave; disponible búsqueda manual"))
    print("Publicaciones de Facebook / Apify: " + ("token configurado" if APIFY_TOKEN else "sin token"))
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
