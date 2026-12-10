"""Consultas opcionales a proveedores de razas. Claves sólo en servidor local."""
import json
import os
import re
import time
from collections import deque
import unicodedata
from urllib.parse import urlencode
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError

PROVIDERS = {
    "dog": ("THE_DOG_API_KEY", "https://api.thedogapi.com/v1/breeds/search", "q", "x-api-key"),
    "ninjas": ("API_NINJAS_KEY", "https://api.api-ninjas.com/v1/dogs", "name", "X-Api-Key"),
}
NINJAS_REQUESTS = deque()

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def key_status():
    return {p: bool(os.environ.get(spec[0], "").strip()) for p, spec in PROVIDERS.items()}

def normalized(name):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower())

def read_json(url, header, key):
    request = Request(url, headers={header: key, "Accept": "application/json", "User-Agent": "PetMatch-local/1"})
    with build_opener(NoRedirect()).open(request, timeout=10) as response:
        data = response.read(2_000_001)
        if len(data) > 2_000_000:
            raise ValueError("Respuesta demasiado grande")
        return json.loads(data)

def lookup_breed(provider, name, getter=read_json):
    env, url, parameter, header = PROVIDERS[provider]
    key = os.environ.get(env, "").strip()
    if not key:
        return {"status": "no_key"}
    if provider == "ninjas":
        now = time.monotonic()
        while NINJAS_REQUESTS and now - NINJAS_REQUESTS[0] >= 3600:
            NINJAS_REQUESTS.popleft()
        if len(NINJAS_REQUESTS) >= 100:
            return {"status": "quota"}
        NINJAS_REQUESTS.append(now)
    try:
        result = getter(url + "?" + urlencode({parameter: name}), header, key)
        if not isinstance(result, list):
            return {"status": "unavailable"}
        rows = result
        matches = [row for row in rows if isinstance(row, dict) and isinstance(row.get("name"), str) and normalized(row["name"]) == normalized(name)]
        if len(matches) != 1:
            return {"status": "ambiguous" if len(matches) > 1 else "not_found"}
        row = matches[0]
        # Never return the provider key, photos, or arbitrary response fields.
        fields = ("name","id","temperament","life_span","origin","breed_group","weight","height","male_weight_kg","female_weight_kg","male_height_cm","female_height_cm","daily_exercise_time_minutes","shedding_score","grooming_score","good_with_other_dogs_score","barking_score","grooming_type","exercise_type","family_friendly") if provider == "dog" else ("name","good_with_children","good_with_other_dogs","good_with_strangers","shedding","grooming","drooling","energy","barking","trainability","playfulness","protectiveness","coat_length","min_life_expectancy","max_life_expectancy","min_height_male","max_height_male","min_height_female","max_height_female","min_weight_male","max_weight_male","min_weight_female","max_weight_female")
        return {"status": "ok", "record": {k: row[k] for k in fields if k in row}}
    except HTTPError as exc:
        return {"status": "denied" if exc.code in (401,403) else "quota" if exc.code == 429 else "unavailable"}
    except Exception:
        return {"status": "unavailable"}

def lookup_all(name, providers=None, aliases=None):
    """Try the canonical name, then at most two catalog-provided aliases.
    Never transfer values from a merely similar breed; ambiguous results stay unknown.
    Each attempt counts toward the provider quota.
    """
    selected = list(PROVIDERS) if providers is None else providers
    names = [name]
    seen = {normalized(name)}
    for alias in (aliases or []):
        key = normalized(alias)
        if key and key not in seen and len(names) < 3:
            names.append(alias)
            seen.add(key)
    results = {}
    for provider in selected:
        for candidate in names:
            result = lookup_breed(provider, candidate)
            if result["status"] != "not_found":
                break
        results[provider] = {**result, "queried_name": candidate}
    return results
