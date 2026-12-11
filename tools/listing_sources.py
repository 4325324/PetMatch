"""Public listing discovery. No invented availability, breed or price."""
import json
import re
from urllib.parse import urlencode, urlsplit, parse_qs
from urllib.request import Request, urlopen
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from concurrent.futures import ThreadPoolExecutor

def clean(value, limit=350):
    return value.strip()[:limit] if isinstance(value, str) else ""

def safe_url(value):
    try:
        u = urlsplit(value)
        return value if u.scheme == "https" and u.hostname and not u.username and not u.password else ""
    except (ValueError, TypeError, AttributeError):
        return ""

def price_mentions(text):
    # Preserve literal currency and formatting; do not convert or assume currency.
    pattern = r"(?<!\w)(?:(?:MXN|USD|EUR|CAD|GBP|AUD|BRL|ARS|COP|CLP|PEN)\s*[$€£]?\s*\d[\d.,]*|(?:US\$|MX\$|R\$|[$€£])\s*\d[\d.,]*(?:\s*(?:MXN|USD|EUR|CAD|GBP|pesos|d[oó]lares))?|\d[\d.,]*\s*(?:MXN|USD|EUR|CAD|GBP|pesos|d[oó]lares|€|£))(?!\w)"
    return list(dict.fromkeys(m.group(0).strip() for m in re.finditer(pattern, text, re.I)))[:4]

def normalize_results(data):
    rows, seen = [], set()
    for item in (data.get("organic_results") or [])[:30]:
        if not isinstance(item, dict):
            continue
        url = safe_url(item.get("link"))
        title = clean(item.get("title"), 180)
        snippet = clean(item.get("snippet"), 650)
        if not url or not title or url in seen:
            continue
        seen.add(url)
        host = (urlsplit(url).hostname or "").lower()
        path = urlsplit(url).path
        published = clean(item.get("date"), 80)
        if host in ("adoptist.com", "www.adoptist.com") and re.fullmatch(r"/listing/[^/]+/?", path):
            match = re.search(r"\b[Aa]ñadido el\s+(\d{1,2}/\d{1,2}/\d{4})\b", snippet)
            if match:
                published = match.group(1)
        rows.append({"title": title, "url": url, "snippet": snippet,
                     "source": urlsplit(url).hostname,
                     "price_mentions": price_mentions(title + " " + snippet),
                     "thumbnail": safe_url(item.get("thumbnail")) or safe_url(item.get("serpapi_thumbnail")), "date": published})
    return rows

def search_publications(breed, place, country, mode, key, city="", state="", start=0, aliases=(), channel="web"):
    if channel in ("maps", "vet_maps"):
        return search_places(breed, place, country, mode, key, city, state, veterinary=channel=="vet_maps")
    params = publication_params(breed, place, country, mode, key, city, state, start, aliases, channel)
    req = Request("https://serpapi.com/search.json?" + urlencode(params),
                  headers={"User-Agent": "PetMatchExpert/1.0", "Accept": "application/json"})
    try:
        with urlopen(req, timeout=20) as response:
            raw = response.read(4000001)
    except HTTPError as exc:
        raise ValueError({401:"Clave de SerpApi no válida",403:"SerpApi denegó el acceso",429:"Cuota o límite de SerpApi alcanzado",400:"SerpApi rechazó la consulta"}.get(exc.code,"SerpApi HTTP "+str(exc.code))) from None
    except (URLError, TimeoutError):
        raise ValueError("Sin conexión con SerpApi o tiempo agotado") from None
    if len(raw) > 4000000:
        raise ValueError("Respuesta demasiado grande")
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Respuesta inválida de SerpApi")
    if data.get("error"):
        message = str(data["error"]).lower()
        if "no results" in message or "hasn't returned any results" in message:
            return {"results":[],"next_start":None}
        raise ValueError("Cuota de SerpApi alcanzada" if any(x in message for x in ("quota","credit","limit","searches left")) else "SerpApi informó un error en la búsqueda")
    return {"results": normalize_results(data), "next_start": next_offset(data, start), "checked_at": datetime.now(timezone.utc).isoformat()}


def search_publication_pages(breed, place, country, mode, key, city="", state="", start=0, aliases=(), pages=1, fetch_page=None):
    """Follow provider pagination with a bounded request budget; preserve partial results."""
    fetch_page = fetch_page or search_publications
    rows, seen, errors = [], set(), []
    offset = start
    successes = 0
    for _ in range(max(1, min(3, pages))):
        try:
            data = fetch_page(breed, place, country, mode, key, city, state, offset, aliases)
        except Exception:
            if not successes:
                raise
            errors.append(mode)
            break
        successes += 1
        for row in data["results"]:
            url = row.get("url")
            if url and url not in seen:
                seen.add(url)
                rows.append(row)
        nxt = data.get("next_start")
        if type(nxt) is not int or not offset < nxt <= 200:
            offset = None
            break
        offset = nxt
    return {"results":rows,"next_start":offset,"errors":errors,"checked_at":datetime.now(timezone.utc).isoformat()}

def next_offset(data, start):
    # Parse only the offset, never follow a supplied URL or forward secrets.
    for key in ("serpapi_pagination", "pagination"):
        p = data.get(key)
        if not isinstance(p, dict):
            continue
        for value in (p.get("next"), p.get("next_link")):
            if not isinstance(value, str):
                continue
            try:
                values = parse_qs(urlsplit(value).query).get("start", [])
                n = int(values[0]) if len(values) == 1 else -1
                if start < n <= 200:
                    return n
            except (ValueError, TypeError):
                pass
    return None

# Geographic search hints, not proof of the seller's location.
MX_REGIONAL_QUERIES = {
    "regional_north": ("Baja California", "Baja California Sur", "Sonora", "Chihuahua", "Coahuila", "Nuevo León", "Tamaulipas", "Sinaloa", "Durango", "Monterrey", "Tijuana", "Mexicali"),
    "regional_centre": ("Jalisco", "Nayarit", "Colima", "Michoacán", "Guanajuato", "Aguascalientes", "Zacatecas", "San Luis Potosí", "Querétaro", "Guadalajara", "León"),
    "regional_south": ("CDMX", "Estado de México", "Hidalgo", "Morelos", "Puebla", "Tlaxcala", "Veracruz", "Guerrero", "Oaxaca", "Chiapas", "Tabasco", "Campeche", "Yucatán", "Quintana Roo"),
}

def publication_params(breed, place, country, mode, key, city="", state="", start=0, aliases=(), channel="web"):
    countries = {"mx": ("es", "México"), "us": ("en", "United States"),
                 "ca": ("en", "Canada"), "es": ("es", "España"),
                 "ar": ("es", "Argentina"), "co": ("es", "Colombia"),
                 "cl": ("es", "Chile"), "gb": ("en", "United Kingdom"),
                 "pe": ("es", "Perú"), "au": ("en", "Australia"),
                 "br": ("pt", "Brasil"), "fr": ("fr", "France"),
                 "de": ("de", "Deutschland"), "world": ("en", "")}
    countries.update({"bo":("es","Bolivia"), "cr":("es","Costa Rica"), "cu":("es","Cuba"), "ec":("es","Ecuador"), "sv":("es","El Salvador"), "gt":("es","Guatemala"), "ht":("fr","Haití"), "hn":("es","Honduras"), "ni":("es","Nicaragua"), "pa":("es","Panamá"), "py":("es","Paraguay"), "do":("es","República Dominicana"), "uy":("es","Uruguay"), "ve":("es","Venezuela")})
    countries.update({"ag":("en","Antigua and Barbuda"),"bs":("en","Bahamas"),"bb":("en","Barbados"),"bz":("en","Belize"),"dm":("en","Dominica"),"gd":("en","Grenada"),"gy":("en","Guyana"),"jm":("en","Jamaica"),"kn":("en","Saint Kitts and Nevis"),"lc":("en","Saint Lucia"),"vc":("en","Saint Vincent and the Grenadines"),"sr":("en","Suriname"),"tt":("en","Trinidad and Tobago")})
    lang, country_name = countries[country]
    if mode not in ("sale", "adoption"):
        raise ValueError("Solo anuncios de venta o adopción")
    # Natural search phrases recover indexed classifieds and sellers, not only exact wording.
    terms = {"es": ("cachorros venta", "perros adopción"),
             "en": ("puppies for sale", "dogs adoption"),
             "pt": ("filhotes venda", "cães adoção"),
             "fr": ("chiots vente", "chiens adoption"),
             "de": ("Welpen kaufen", "Hunde Adoption")}
    phrase = terms[lang][0 if mode == "sale" else 1]
    clean_term = lambda x: re.sub(r'[^\w\s.,()\-]', " ", x).strip()
    region = ", ".join(clean_term(x) for x in (city,state) if x.strip()) or clean_term(place)
    search_breed = "Gran Danés" if lang == "es" and breed.strip().casefold() == "great dane" else breed
    names = list(dict.fromkeys(clean_term(x) for x in (search_breed, breed, *aliases) if clean_term(x)))
    quoted = ['"' + n + '"' for n in names]
    breed_query = "(" + " OR ".join(quoted) + ")" if len(quoted)>1 else quoted[0]
    if lang == "es":
        phrase = '(venta OR vendo OR "camada disponible" OR "cachorros disponibles")' if mode == "sale" else '(adopción OR adoptar OR "busca hogar" OR "se regala")'
    if channel == "facebook":
        phrase += " site:facebook.com"
    elif channel == "classifieds":
        if lang == "es":
            phrase += " (site:ciudadanuncios.com.mx OR site:ensenada.net OR site:petzlover.com/mx/ OR site:mundimascota.com.mx OR site:petshome.app OR site:planetamexico.com.mx OR site:fcm.mx OR site:perrosdemexico.com.mx)" if mode == "sale" and country=="mx" else " (site:buscafuska.com OR site:adoptaunamascota.com.mx OR site:adoptamascota.com OR site:lomitos.mx OR site:adoptist.com/listing/ OR site:foundna.com OR site:adopta.com.mx OR site:cantento.com OR site:adoptare.org)" if country=="mx" else ""
        else:
            phrase += " (classifieds OR breeder OR listing)" if mode == "sale" else " (shelter OR rescue OR listing)"
    if channel in MX_REGIONAL_QUERIES and country == "mx":
        region = "(" + " OR ".join('"' + v + '"' for v in MX_REGIONAL_QUERIES[channel]) + ")"
        country_name = ""
    if channel == "individuals" and country == "mx":
        phrase = "site:adoptist.com/listing/" if mode == "adoption" else 'site:petzlover.com/mx/ ("cachorros" OR "en venta" OR "disponibles")'
        country_name = ""
    query = " ".join(x for x in (breed_query, phrase, region, country_name) if x)
    params = {"engine": "google", "device":"desktop", "q":query, "hl":lang, "api_key":key, "start":start}
    if channel in ("facebook", "classifieds", "individuals") or channel in MX_REGIONAL_QUERIES:
        params["tbs"] = "qdr:m3"
    if country != "world":
        params["gl"] = country
        # Region remains in query; avoid unsupported provider location names.
    return params

def normalize_places(data):
    """Map listings are contact leads, not confirmed inventory or breed matches."""
    rows, seen = [], set()
    items = data.get("local_results", [])
    if isinstance(items, dict):
        items = items.get("places", [])
    if not isinstance(items, list):
        items = []
    for item in items[:30]:
        if not isinstance(item, dict):
            continue
        title, address = clean(item.get("title"), 180), clean(item.get("address"), 300)
        category = clean(item.get("type"), 120)
        categories = [clean(x, 120) for x in item.get("types", []) if isinstance(x,str)] if isinstance(item.get("types"), list) else []
        desc = clean(item.get("description"), 350)
        identity = clean(item.get("place_id"), 180)
        dedup = identity or (title, address)
        if not title or not address or dedup in seen:
            continue
        seen.add(dedup)
        params = {"api": 1, "query": title + " " + address}
        if identity.startswith("ChIJ"):
            params["query_place_id"] = identity
        rating = item.get("rating")
        reviews = item.get("reviews")
        rows.append({"title":title,"address":address,"category":category,
                     "description":desc,"phone":clean(item.get("phone"),60),
                     "thumbnail":safe_url(item.get("thumbnail")) or safe_url(item.get("serpapi_thumbnail")),
                     "country":clean(item.get("country"),100),"categories":categories,
                     "hours":clean(item.get("hours"),120),
                     "website":safe_url(item.get("website")),"url":"https://www.google.com/maps/search/?"+urlencode(params),
                     "rating":rating if type(rating) in (int,float) and 0 <= rating <= 5 else None,
                     "reviews":reviews if type(reviews) is int and reviews >= 0 else None,
                     "source":"Google Maps / SerpApi"})
    return rows


def search_all_sources(breed, place, country, mode, key, city="", state="", start=0, aliases=(), fetch_page=None):
    """Independent public searches; paginate general web results."""
    fetch_page = fetch_page or search_publications
    channels = ("web", "facebook", "classifieds", "maps") if start == 0 and country != "world" else ("web", "facebook", "classifieds") if start == 0 else ("web",)
    if start == 0 and country == "mx":
        channels += ("individuals",)
        if not (city or state or place):
            channels += tuple(MX_REGIONAL_QUERIES)
    if "maps" in channels and mode == "adoption" and (city or state or place):
        channels += ("vet_maps",)
    rows, seen, errors, next_start, success = [], set(), [], None, 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {channel:pool.submit(fetch_page,breed,place,country,mode,key,city,state,start,aliases,channel) for channel in channels}
        for channel, job in jobs.items():
            try:
                result = job.result()
                success += 1
                if channel == "web":
                    next_start = result.get("next_start")
                for row in result.get("results",[]):
                    url = row.get("url")
                    if url and url not in seen:
                        rows.append({**row,"_channel":channel})
                        seen.add(url)
            except Exception as exc:
                message = str(exc) if type(exc) is ValueError and str(exc).startswith(("SerpApi","Clave de SerpApi","Cuota","Sin conexión","Respuesta inválida")) else "No se pudo consultar la fuente"
                errors.append(channel + ": " + message)
    if not success:
        raise ValueError("; ".join(errors))
    return {"results":rows,"next_start":next_start,"errors":errors,"checked_at":datetime.now(timezone.utc).isoformat()}


def search_places(breed, place, country, mode, key, city="", state="", veterinary=False):
    """Physical contacts only. Never infer that a particular dog is available."""
    region = ", ".join(x.strip() for x in (city, state) if x.strip()) or place
    lang = publication_params(breed,place,country,mode,key,city,state)["hl"]
    country_name = {"ag":"Antigua and Barbuda","bs":"Bahamas","bb":"Barbados","bz":"Belize","dm":"Dominica","gd":"Grenada","gy":"Guyana","jm":"Jamaica","kn":"Saint Kitts and Nevis","lc":"Saint Lucia","vc":"Saint Vincent and the Grenadines","sr":"Suriname","tt":"Trinidad and Tobago", "bo":"Bolivia","cr":"Costa Rica","cu":"Cuba","ec":"Ecuador","sv":"El Salvador","gt":"Guatemala","ht":"Haití","hn":"Honduras","ni":"Nicaragua","pa":"Panamá","py":"Paraguay","do":"República Dominicana","uy":"Uruguay","ve":"Venezuela", "mx":"México","us":"United States","es":"España","ca":"Canada","ar":"Argentina","co":"Colombia","cl":"Chile","pe":"Perú","br":"Brasil","gb":"United Kingdom","fr":"France","de":"Deutschland","au":"Australia"}.get(country,"")
    term = (("criaderos de perros "+breed) if mode=="sale" else "refugios y centros de adopción de perros") if lang=="es" else (("dog breeders "+breed) if mode=="sale" else "dog rescue adoption shelters")
    if lang=="es" and mode=="sale" and breed.strip().casefold() in ("german shepherd","german shepherd dog"):
        term = "criaderos de pastor alemán"
    if veterinary:
        term = "veterinarias con adopción de perros" if lang=="es" else "veterinary clinics with dog adoption"
    query = ", ".join(x for x in (term, region, country_name) if x)
    params = {"engine":"google_maps","type":"search","q":query,"hl":lang,"gl":country,"api_key":key}
    req = Request("https://serpapi.com/search.json?"+urlencode(params),headers={"User-Agent":"PetMatch/2.0","Accept":"application/json"})
    try:
        with urlopen(req,timeout=20) as response:
            raw=response.read(4000001)
    except HTTPError as exc:
        raise ValueError({401:"Clave de SerpApi no válida",429:"Cuota o límite de SerpApi alcanzado"}.get(exc.code,"SerpApi HTTP "+str(exc.code))) from None
    except (URLError, TimeoutError):
        raise ValueError("Sin conexión con SerpApi o tiempo agotado") from None
    if len(raw)>4000000:
        raise ValueError("Respuesta demasiado grande")
    data=json.loads(raw)
    if not isinstance(data,dict) or data.get("error"):
        raise ValueError("SerpApi no pudo consultar Google Maps")
    if isinstance(data.get("place_results"),dict) and not data.get("local_results"):
        data={"local_results":[data["place_results"]]}
    return {"results":[{**x,"_place":True,"_vet":veterinary} for x in normalize_places(data)],"next_start":None}
