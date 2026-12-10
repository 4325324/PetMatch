"""Servidor local opcional para búsquedas nuevas; la clave nunca llega al navegador."""
import json
import os
import time
import threading
import mimetypes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from update_prices import shopping
from breed_sources import key_status, lookup_all
from listing_sources import search_publications, search_publication_pages
from concurrent.futures import ThreadPoolExecutor
from build_knowledge import ensure_snapshot

ROOT = Path(__file__).resolve().parent.parent
KEY = os.environ.get("SERPAPI_KEY", "").strip()
PORT = 8000
ORIGINS = {f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}"}
last_request = 0.0
search_lock = threading.Lock()
breed_lock = threading.Lock()
mimetypes.add_type('text/javascript', '.mjs')

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def setup(self):
        self.request.settimeout(45)
        super().setup()

    def allowed_static(self):
        p = urlsplit(self.path).path
        return p in ("/", "/index.html", "/data/prices.json", "/data/knowledge.json", "/data/open-registry.json") or (
            p.startswith(("/js/", "/css/", "/tests/")) and
            "%" not in p and ".." not in p and "\\" not in p and
            Path(p).suffix in (".mjs", ".js", ".css", ".html")
        )

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/breed-sources/health":
            return self.respond(200, {"providers": key_status()})
        if path == "/api/health":
            return self.respond(200, {"status": "ok", "key_configured": bool(KEY)})
        if not self.allowed_static():
            self.send_error(404)
            return
        super().do_GET()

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
                offers = shopping(query.strip() + " México", KEY, fresh=True)
            except Exception:
                return self.respond(502, {"error": "No se pudo consultar el proveedor; revisa conexión, clave y cuota."})
            return self.respond(200, {"offers": offers})
        finally:
            search_lock.release()

    def listings(self):
        global last_request
        if self.headers.get("Origin") not in ORIGINS or self.headers.get("X-PetMatch") != "listings":
            return self.respond(403, {"error": "Consulta local no autorizada"})
        if not KEY:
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
            if country not in ("mx","us","ca","es","ar","co","cl","gb","pe","au","br","fr","de","world") or mode not in ("sale","adoption","both"):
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
        if not search_lock.acquire(blocking=False):
            return self.respond(429, {"error": "Ya hay una consulta de SerpApi en curso."})
        try:
            if time.monotonic() - last_request < 2:
                return self.respond(429, {"error": "Espera unos segundos antes de buscar."})
            last_request = time.monotonic()
            nationwide = country == "mx" and not city.strip() and not state.strip() and not place.strip()
            def query_kind(kind, offset):
                pages = 3 if nationwide and offset == 0 else 1
                return search_publication_pages(breed.strip(), place.strip(), country, kind, KEY, city.strip(), state.strip(), offset, [a.strip() for a in aliases], pages=pages)
            if mode != "both":
                try:
                    result = query_kind(mode, start)
                except Exception:
                    return self.respond(502, {"error": "No se pudo consultar SerpApi; revisa conexión, clave y cuota."})
                last_request = time.monotonic()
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
                            errors.append(kind)
                    except Exception:
                        errors.append(kind)
            last_request = time.monotonic()
            if not successes:
                return self.respond(502, {"error": "No se pudieron consultar las publicaciones; revisa conexión, clave y cuota."})
            return self.respond(200, {"results":results,"next_offsets":next_offsets,"errors":errors})

        finally:
            search_lock.release()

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
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
