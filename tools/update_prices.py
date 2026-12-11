"""Consulta opcional de fuentes externas. No contiene claves ni precios inventados."""
import argparse
import datetime as dt
import json
import os
import re
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parent.parent

def request_json(url):
    req = Request(url, headers={"User-Agent": "PetMatchExpert/1.0 (academic price reference)", "Accept": "application/json"})
    with urlopen(req, timeout=25) as response:
        return json.load(response)

def package_kg(title):
    matches = re.findall(r"(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(kg|g)\b", title, re.I)
    if len(matches) != 1 or re.search(r"\b(?:pack|paquete|piezas|multipack)\b|\d+\s*[x×]\s*\d+", title, re.I):
        return None
    n, unit = matches[0]
    return float(n.replace(",", ".")) / (1000 if unit.lower() == "g" else 1)

def advertised_weight(title, description=""):
    weight = package_kg(title)
    if weight is not None and weight > 0:
        return weight
    # Only explicit package wording in the description, never feeding amounts.
    matches = re.findall(r"\b(?:bolsa|costal|saco|empaque|presentaci[oó]n|contenido neto)\s*(?:de|:)?\s*(\d+(?:[.,]\d+)?)\s*(kg|g)\b", description, re.I)
    values = {float(n.replace(",", ".")) / (1000 if u.lower() == "g" else 1) for n, u in matches}
    if len(values) == 1 and not re.search(r"\b(?:pack|paquete|piezas|multipack)\b|\d+\s*[x×]\s*\d+", title, re.I):
        value = values.pop()
        return value if value > 0 else None
    return None

MARKETS = {"mx":("México","MXN","es","google.com.mx"),"ar":("Argentina","ARS","es","google.com.ar"),"br":("Brasil","BRL","pt","google.com.br"),"cl":("Chile","CLP","es","google.cl"),"co":("Colombia","COP","es","google.com.co"),"us":("United States","USD","en","google.com"),"ca":("Canada","CAD","en","google.ca")}
def shopping(query, key, fresh=False, country="mx", city="", state=""):
    name,currency,lang,domain = MARKETS[country]
    params = {"engine": "google_shopping", "q": query+" "+name, "gl": country, "hl": lang, "google_domain": domain, "api_key": key}
    search_location = ""
    if city and state:
        search_location = ", ".join((city, state, {"mx":"Mexico","br":"Brazil"}.get(country, name)))
        params["location"] = search_location
    if fresh:
        params["no_cache"] = "true"
    data = request_json("https://serpapi.com/search.json?" + urlencode(params))
    if data.get("error"):
        raise RuntimeError("El proveedor rechazó la consulta; revisa la clave o la cuota.")
    rows = []
    for item in data.get("shopping_results", []):
        if not isinstance(item, dict) or item.get("second_hand_condition"):
            continue
        label = item.get("price", "")
        amount = item.get("extracted_price")
        title = item.get("title")
        store = item.get("source")
        # Mexico-localized $ or explicit MXN; reject explicitly foreign currencies.
        if not isinstance(label, str) or not re.search(r"\$|"+currency, label, re.I) or re.search(r"EUR|€|GBP|£", label, re.I):
            continue
        if any(other in label.upper() for other in ("MXN","ARS","BRL","CLP","COP","USD","CAD") if other != currency):
            continue
        if (country!="us" and re.search(r"US\s*\$",label,re.I)) or (country!="ca" and re.search(r"(?<![A-Z])C\s*\$",label,re.I)):
            continue
        if (country=="br" and not re.search(r"R\$|BRL",label,re.I)) or (country!="br" and "R$" in label.upper()):
            continue
        if not isinstance(amount, (int, float)) or isinstance(amount, bool) or not 0 < amount < 100000000 or not isinstance(title, str) or not isinstance(store, str):
            continue
        if item.get("installment") or re.search(r"\b(?:mensualidades|al mes|por mes|msi)\b", label, re.I):
            continue
        rows.append({"title": title, "store": store, "price": amount, "currency": currency, "country":country, "kg": advertised_weight(title, item.get("snippet") if isinstance(item.get("snippet"), str) else ""),
                     "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(), "source": "SerpApi / Google Shopping "+name,
                     "url": item.get("product_link") or item.get("link") or "", "thumbnail": item.get("thumbnail") or "", "source_icon": item.get("source_icon") or "",
                     "description": item.get("snippet") if isinstance(item.get("snippet"), str) else "",
                     "query": query, "price_label": label, "search_location": search_location})
    return rows

def petfood(code):
    if not re.fullmatch(r"\d{8,14}", code):
        raise ValueError("Código de barras inválido.")
    data = request_json("https://world.openpetfoodfacts.org/api/v3/product/" + code + ".json")
    product = data.get("product")
    if not isinstance(product, dict) or not product:
        print("No se encontró el producto en la base abierta.")
        return
    print(json.dumps({k: product.get(k) for k in ("code", "product_name", "product_name_es", "brands", "quantity", "ingredients_text_es", "nutriments")}, ensure_ascii=False, indent=2))
    print("Open Pet Food Facts: información colaborativa, no es una fuente de precios ni de raciones veterinarias.")

def main():
    p = argparse.ArgumentParser(description="Actualiza precios de referencia o identifica un alimento por código de barras.")
    p.add_argument("--query", action="append", help="Búsqueda de alimento en México; se puede repetir.")
    p.add_argument("--barcode", help="Consulta de producto en Open Pet Food Facts.")
    args = p.parse_args()
    if args.barcode:
        petfood(args.barcode)
        return
    key = os.environ.get("SERPAPI_KEY", "").strip()
    if not key:
        p.error("Define SERPAPI_KEY en tu terminal. No la guardes en GitHub.")
    queries = args.query or ["croquetas perro adulto 15 kg México"]
    if len(queries) > 10:
        p.error("Máximo 10 consultas por ejecución.")
    result = {}
    for query in queries:
        for row in shopping(query, key):
            result[(row["title"], row["store"], row["price"])] = row
    if not result:
        raise RuntimeError("No se encontraron precios utilizables. Se conserva el catálogo anterior.")
    path = ROOT / "data" / "prices.json"
    path.parent.mkdir(exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps({"offers": list(result.values())}, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(path)
    print(f"Guardadas {len(result)} ofertas en {path}. Verifica moneda, peso, disponibilidad y envío.")

if __name__ == "__main__":
    try:
        main()
    except (HTTPError, URLError, TimeoutError, RuntimeError, ValueError) as exc:
        # Avoid printing request URLs or exception details that could contain the API key.
        print("No se pudo completar la consulta:", type(exc).__name__)
        raise SystemExit(1)
