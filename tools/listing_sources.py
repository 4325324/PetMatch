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
                     "price_mentions": price_mentions(title + " " + snippet)})
    return rows

def search_publications(breed, place, country, mode, key):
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
    phrase = terms[lang][0 if mode == "sale" else 1]
    params = {"engine": "google", "q": " ".join(x for x in (breed, phrase, place, country_name) if x),
              "hl": lang, "api_key": key}
    if country != "world":
        params["gl"] = country
    req = Request("https://serpapi.com/search.json?" + urlencode(params),
                  headers={"User-Agent": "PetMatchExpert/1.0", "Accept": "application/json"})
    with urlopen(req, timeout=20) as response:
        raw = response.read(2000001)
    if len(raw) > 2000000:
        raise ValueError("Respuesta demasiado grande")
    data = json.loads(raw)
    if not isinstance(data, dict) or data.get("error"):
        raise ValueError("Proveedor no disponible")
    return {"results": normalize_results(data), "checked_at": datetime.now(timezone.utc).isoformat()}
