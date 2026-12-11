"""Public listing discovery. No invented availability, breed or price."""
import json
import re
from urllib.parse import urlencode, urlsplit, parse_qs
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
    for item in (data.get("organic_results") or [])[:30]:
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
                     "thumbnail": safe_url(item.get("thumbnail")) or safe_url(item.get("serpapi_thumbnail")), "date": clean(item.get("date"), 80)})
    return rows

def search_publications(breed, place, country, mode, key, city="", state="", start=0, aliases=()):
    params = publication_params(breed, place, country, mode, key, city, state, start, aliases)
    req = Request("https://serpapi.com/search.json?" + urlencode(params),
                  headers={"User-Agent": "PetMatchExpert/1.0", "Accept": "application/json"})
    with urlopen(req, timeout=20) as response:
        raw = response.read(4000001)
    if len(raw) > 4000000:
        raise ValueError("Respuesta demasiado grande")
    data = json.loads(raw)
    if not isinstance(data, dict) or data.get("error"):
        raise ValueError("Proveedor no disponible")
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

def publication_params(breed, place, country, mode, key, city="", state="", start=0, aliases=()):
    countries = {"mx": ("es", "México"), "us": ("en", "United States"),
                 "ca": ("en", "Canada"), "es": ("es", "España"),
                 "ar": ("es", "Argentina"), "co": ("es", "Colombia"),
                 "cl": ("es", "Chile"), "gb": ("en", "United Kingdom"),
                 "pe": ("es", "Perú"), "au": ("en", "Australia"),
                 "br": ("pt", "Brasil"), "fr": ("fr", "France"),
                 "de": ("de", "Deutschland"), "world": ("en", "")}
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
    query = " ".join(x for x in (clean_term(search_breed), phrase, region, country_name) if x)
    params = {"engine": "google", "device":"desktop", "q":query, "hl":lang, "api_key":key, "start":start}
    if country != "world":
        params["gl"] = country
        if region:
            params["location"] = ", ".join(x for x in (region, country_name) if x)
        # Location is also in the query; it never proves a seller is local.
    return params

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
