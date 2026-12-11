"""Public post search using the official Apify Actor. No login or private groups."""
import json
import re
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from listing_sources import safe_url, clean, price_mentions

ACTOR = "apify~facebook-search-scraper"
MAX_RESULTS = 40
MAX_CHARGE_USD = 0.30
COUNTRIES = {"mx":"México","us":"United States","ca":"Canada","es":"España","ar":"Argentina","co":"Colombia","cl":"Chile","pe":"Perú","au":"Australia","gb":"United Kingdom","br":"Brasil","fr":"France","de":"Deutschland","world":""}


def actor_input(breed, aliases, city, state, country, mode):
    name = "Gran Danés" if country in ("mx","es","ar","co","cl","pe") and breed.lower() == "great dane" else breed
    names = list(dict.fromkeys([name, breed, *aliases]))[:2]
    if country in ("mx","es","ar","co","cl","pe"):
        sale, adoption = "en venta", "en adopción"
    else:
        sale, adoption = "for sale", "adoption"
    phrases = [sale, adoption] if mode == "both" else [sale if mode == "sale" else adoption]
    region = ", ".join(x for x in (city, state, COUNTRIES[country]) if x)
    # Search location is a query hint, never proof of the seller's location.
    queries = [" ".join(x for x in (n, phrase, region) if x) for phrase in phrases for n in names]
    return {"categories": queries, "searchType": "posts", "resultsLimit": MAX_RESULTS}


def normalize_posts(items, mode):
    rows, seen = [], set()
    for item in items:
        if not isinstance(item, dict):
            continue
        url = safe_url(item.get("url"))
        if not url:
            continue
        u = urlsplit(url)
        host = u.hostname or ""
        if host != "facebook.com" and not host.endswith(".facebook.com"):
            continue
        if not re.search(r"/(?:posts|permalink|reel|videos)/|/(?:story|permalink|photo)\.php|/share/[prv]/|/groups/[^/]+/posts/", u.path, re.I):
            continue
        text = clean(item.get("text"), 5000)
        if not text:
            continue
        identity = str(item.get("postId") or url)
        if identity in seen:
            continue
        seen.add(identity)
        thumbnail = ""
        media = item.get("media")
        for img in media if isinstance(media, list) else []:
            if not isinstance(img, dict):
                continue
            image = img.get("image")
            thumbnail = safe_url(img.get("thumbnail")) or safe_url(image.get("uri") if isinstance(image, dict) else "")
            if thumbnail:
                break
        date = clean(item.get("time"), 40)
        # A neutral title avoids inventing a seller's intent; the actual post is evaluated by the UI.
        title = " ".join(text.split())[:110]
        if len(" ".join(text.split())) > 110:
            title += "…"
        for kind in ("sale","adoption") if mode == "both" else (mode,):
            rows.append({"title":title,"snippet":text,"url":url,"source":"Facebook / Apify","date":date[:10],"thumbnail":thumbnail,"price_mentions":price_mentions(text),"_mode":kind,"_social":True,"post_id":identity})
    return rows


def search_social(breed, aliases, city, state, country, mode, token, opener=urlopen):
    params = urlencode({"timeout":55,"maxTotalChargeUsd":MAX_CHARGE_USD,"limit":MAX_RESULTS,"clean":"true","restartOnError":"false","forcePermissionLevel":"LIMITED_PERMISSIONS"})
    req = Request("https://api.apify.com/v2/actors/"+ACTOR+"/run-sync-get-dataset-items?"+params,
                  data=json.dumps(actor_input(breed, aliases, city, state, country, mode),ensure_ascii=False).encode("utf-8"),
                  headers={"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"},method="POST")
    try:
        with opener(req, timeout=65) as response:
            raw = response.read(8000001)
    except HTTPError as exc:
        raise ValueError({401:"Apify: token inválido",403:"Apify: acceso denegado; revisa los permisos del token",402:"Apify: revisa créditos y facturación",429:"Apify: límite de consultas",408:"Apify: tiempo agotado"}.get(exc.code,"Apify: error HTTP "+str(exc.code))) from None
    except (URLError, TimeoutError):
        raise ValueError("Apify: sin conexión o tiempo agotado; revisa la ejecución en tu consola") from None
    if len(raw)>8000000:
        raise ValueError("Apify: respuesta demasiado grande")
    data=json.loads(raw)
    if not isinstance(data,list):
        raise ValueError("Apify: formato de respuesta no reconocido")
    return {"results":normalize_posts(data[:MAX_RESULTS],mode),"received":len(data),"source":"Apify"}
