"""Public post search using the Automation Craft Actor on Apify. No login or private groups."""
import json
import re
from datetime import date, timedelta, datetime, timezone
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from listing_sources import safe_url, clean, price_mentions

ACTOR = "automation_craft~facebook-search-scraper"
MAX_RESULTS = 40
MAX_CHARGE_USD = 0.30
COUNTRIES = {"mx":"México","us":"United States","ca":"Canada","es":"España","ar":"Argentina","co":"Colombia","cl":"Chile","pe":"Perú","au":"Australia","gb":"United Kingdom","br":"Brasil","fr":"France","de":"Deutschland","world":""}


COUNTRIES.update({"bo":"Bolivia","cr":"Costa Rica","cu":"Cuba","ec":"Ecuador","sv":"El Salvador","gt":"Guatemala","ht":"Haití","hn":"Honduras","ni":"Nicaragua","pa":"Panamá","py":"Paraguay","do":"República Dominicana","uy":"Uruguay","ve":"Venezuela"})


COUNTRIES.update({"ag":"Antigua and Barbuda","bs":"Bahamas","bb":"Barbados","bz":"Belize","dm":"Dominica","gd":"Grenada","gy":"Guyana","jm":"Jamaica","kn":"Saint Kitts and Nevis","lc":"Saint Lucia","vc":"Saint Vincent and the Grenadines","sr":"Suriname","tt":"Trinidad and Tobago"})


def actor_input(breed, aliases, city, state, country, mode):
    name = "Gran Danés" if country in ("mx","es","ar","co","cl","pe") and breed.lower() == "great dane" else breed
    names = list(dict.fromkeys([name, breed, *aliases]))[:2]
    if country not in ("br","ht","us","ca","gb","au","fr","de","world","ag","bs","bb","bz","dm","gd","gy","jm","kn","lc","vc","sr","tt"):
        sale, adoption = "en venta", "en adopción"
    elif country == "br":
        sale, adoption = "filhotes à venda", "adoção"
    elif country == "ht":
        sale, adoption = "chiots à vendre", "adoption"
    else:
        sale, adoption = "for sale", "adoption"
    phrases = [sale, adoption] if mode == "both" else [sale if mode == "sale" else adoption]
    region = city or state or COUNTRIES[country]
    # Search location is a query hint, never proof of the seller's location.
    queries = list(dict.fromkeys(" ".join(x for x in (n, phrase, region) if x) for phrase in phrases for n in names))
    if country in ("mx","es","ar","co","cl","pe"):
        if mode in ("both","sale"):
            queries.append(" ".join(x for x in (name,"cachorros disponibles",region) if x))
        if mode in ("both","adoption"):
            queries.append(" ".join(x for x in (name,"busca hogar",region) if x))
    return {"searchQueries": queries, "sortBy":"recent", "startDate":"90 days", "maxPostsPerQuery":15, "maxPosts":MAX_RESULTS, "deepSearch":False, "maxConcurrency":1, "maxRunSeconds":90, "includePersonalData":False, "outputFormat":"full"}


def normalize_posts(items, mode):
    rows, seen = [], set()
    for item in items:
        if not isinstance(item, dict) or item.get("type", "post") != "post":
            continue
        url = safe_url(item.get("url")) or safe_url(item.get("postUrl"))
        if not url:
            continue
        u = urlsplit(url)
        host = u.hostname or ""
        if host != "facebook.com" and not host.endswith(".facebook.com"):
            continue
        if not re.search(r"/(?:posts|permalink|reel|videos)/|/(?:story|permalink|photo)\.php|/share/[prv]/|/groups/[^/]+/posts/", u.path, re.I):
            continue
        listing = item.get("listing") if isinstance(item.get("listing"), dict) else {}
        if listing.get("isSold") is True:
            continue
        shared = item.get("sharedPost") if isinstance(item.get("sharedPost"), dict) else {}
        text = clean(" ".join(str(v) for v in (item.get("text"), shared.get("text"), listing.get("title"), listing.get("locationText"), listing.get("priceText")) if isinstance(v,str)), 5000)
        if not text:
            continue
        identity = str(item.get("postId") or url)
        if identity in seen:
            continue
        seen.add(identity)
        preview = item.get("link") if isinstance(item.get("link"), dict) else {}
        thumbnail = safe_url(item.get("imageUrl")) or safe_url(preview.get("imageUrl")) or ""
        media = item.get("media")
        for img in media if isinstance(media, list) else []:
            if not isinstance(img, dict):
                continue
            image = img.get("image")
            thumbnail = safe_url(img.get("imageUrl")) or safe_url(img.get("thumbnail")) or safe_url(image.get("uri") if isinstance(image, dict) else "") or thumbnail
            if thumbnail:
                break
        published = clean(shared.get("createdAt") or item.get("createdAt") or item.get("time"), 40)
        # A neutral title avoids inventing a seller's intent; the actual post is evaluated by the UI.
        title = " ".join(text.split())[:110]
        if len(" ".join(text.split())) > 110:
            title += "…"
        for kind in ("sale","adoption") if mode == "both" else (mode,):
            rows.append({"title":title,"snippet":text,"url":url,"source":"Facebook / Apify","date":published[:10],"thumbnail":thumbnail,"price_mentions":price_mentions(text),"_mode":kind,"_social":True,"post_id":identity})
    return sorted(rows, key=lambda row: row["date"], reverse=True)


def search_social(breed, aliases, city, state, country, mode, token, opener=urlopen):
    params = urlencode({"timeout":120,"maxTotalChargeUsd":MAX_CHARGE_USD,"limit":100,"clean":"true","restartOnError":"false","forcePermissionLevel":"LIMITED_PERMISSIONS"})
    req = Request("https://api.apify.com/v2/actors/"+ACTOR+"/run-sync-get-dataset-items?"+params,
                  data=json.dumps(actor_input(breed, aliases, city, state, country, mode),ensure_ascii=False).encode("utf-8"),
                  headers={"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"},method="POST")
    try:
        with opener(req, timeout=135) as response:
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
    posts = [row for row in data if isinstance(row,dict) and row.get("type","post") == "post"]
    results = normalize_posts(posts[:MAX_RESULTS],mode)
    missing_links = sum(1 for row in posts if not (row.get("url") or row.get("postUrl")))
    reasons = sorted({str(row.get("stopReason")) for row in data if isinstance(row,dict) and row.get("type") == "coverage" and row.get("stopReason")})
    if any(isinstance(row,dict) and row.get("type")=="status" and row.get("status")=="invalid" for row in data):
        raise ValueError("Apify: el buscador rechazó los parámetros.")
    return {"results":results,"received":len(posts),"normalized":len({row["post_id"] for row in results}),"coverage":reasons + (["sin enlace público: "+str(missing_links)] if missing_links else []),"source":"Apify"}
