"""Public listing discovery. No invented availability, breed or price."""
import json
import re
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from datetime import datetime, timezone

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
    for item in data.get("organic_results", [])[:30]:
        if not isinstance(item, dict):
            continue
        url = safe_url(item.get("link"))
        title = clean(item.get("title"), 180)
        snippet = clean(item.get("snippet"), 650)
        if not url or not title or url in seen:
            continue
        seen.add(url)
        rows.append({"title": title, "url": url, "snippet": snippet,
                     "source": urlsplit(url).hostname,
                     "price_mentions": price_mentions(title + " " + snippet),
                     "thumbnail": safe_url(item.get("thumbnail")), "date": clean(item.get("date"), 80)})
    return rows

def search_publications(breed, place, country, mode, key, city="", state=""):
    countries = {"mx": ("es", "México"), "us": ("en", "United States"),
                 "ca": ("en", "Canada"), "es": ("es", "España"),
                 "ar": ("es", "Argentina"), "co": ("es", "Colombia"),
                 "cl": ("es", "Chile"), "gb": ("en", "United Kingdom"),
                 "pe": ("es", "Perú"), "au": ("en", "Australia"),
                 "br": ("pt", "Brasil"), "fr": ("fr", "France"),
                 "de": ("de", "Deutschland"), "world": ("en", "")}
    lang, country_name = countries[country]
    terms = {"es": ("perro cachorro venta criadero precio", "perro adopción refugio"),
             "en": ("dog puppy breeder sale price", "dog adoption rescue shelter"),
             "pt": ("cachorro criador venda preço", "cão adoção abrigo"),
             "fr": ("chien élevage vente prix", "chien adoption refuge"),
             "de": ("Hund Züchter Verkauf Preis", "Hund Adoption Tierheim")}
    phrase = terms[lang][0 if mode in ("sale", "breeders", "fcm") else 1]
    if mode in ("breeders", "shelters"):
        phrase = {"es": ("criadero de perros", "refugio adopción perros"), "en": ("dog breeder", "dog rescue shelter"), "pt": ("criador de cães", "abrigo de cães"), "fr": ("élevage canin", "refuge chiens"), "de": ("Hundezüchter", "Tierheim Hunde")}[lang][0 if mode == "breeders" else 1]
    if mode == "fcm":
        phrase = "criadero camada site:fcm.mx"
    params = {"engine": "google", "q": " ".join(x for x in (breed, phrase, place, country_name) if x),
              "hl": lang, "api_key": key}
    if country != "world":
        params["gl"] = country
    if mode in ("breeders", "shelters"):
        params.update({"engine":"google_maps","type":"search"})
        if place:
            params.update({"location": ", ".join(x for x in (place, country_name) if x), "z": 12 if city else 7})
    elif place and country != "world":
        params["location"] = ", ".join(x for x in (place, country_name) if x)
    req = Request("https://serpapi.com/search.json?" + urlencode(params),
                  headers={"User-Agent": "PetMatchExpert/1.0", "Accept": "application/json"})
    with urlopen(req, timeout=20) as response:
        raw = response.read(2000001)
    if len(raw) > 2000000:
        raise ValueError("Respuesta demasiado grande")
    data = json.loads(raw)
    if not isinstance(data, dict) or data.get("error"):
        raise ValueError("Proveedor no disponible")
    results = normalize_places(data) if mode in ("breeders", "shelters") else normalize_results(data)
    return {"results": results, "checked_at": datetime.now(timezone.utc).isoformat()}

def normalize_places(data):
    """Map listings are contact leads, not confirmed inventory or breed matches."""
    rows, seen = [], set()
    items = data.get("local_results", [])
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
        if identity:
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
