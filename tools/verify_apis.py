"""Prueba REAL de fuentes PetMatch; no imprime claves ni URLs con claves.
Ejecutar desde la raíz: python tools/verify_apis.py
Usa 1 consulta por API de razas y 2 de SerpApi si las claves existen.
No modifica datos ni guarda respuestas.
"""
import json
import os
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from datetime import datetime, timezone
from breed_sources import lookup_breed
from update_prices import shopping
from listing_sources import search_publications

def public_json(url):
    req = Request(url, headers={"Accept":"application/json", "User-Agent":"PetMatchExpert/1.0"})
    with urlopen(req, timeout=15) as response:
        raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise ValueError("Respuesta demasiado grande")
        return json.loads(raw)

def dogapi():
    x = public_json("https://dogapi.dog/api/v2/breeds?page%5Bsize%5D=5&page%5Bnumber%5D=1")
    rows = x.get("data")
    if not isinstance(rows, list):
        return {"estado":"FORMATO_INESPERADO"}
    names = [row.get("attributes", {}).get("name") for row in rows if isinstance(row, dict) and isinstance(row.get("attributes"), dict)]
    names = [n for n in names if isinstance(n,str) and n.strip()]
    meta = x.get("meta", {}).get("pagination", {})
    return {"estado":"OK" if names else "SIN_DATOS_UTILES","registros_muestra":len(names),
            "total_declarado":meta.get("records"),"razas_muestra":names,
            "campos_muestra":sorted(rows[0].get("attributes",{})) if names and isinstance(rows[0].get("attributes"),dict) else []}

def breed(provider):
    r = lookup_breed(provider,"Golden Retriever")
    record = r.get("record",{})
    useful = [k for k,v in record.items() if k not in ("id","name") and v is not None and v != "" and v != [] and v != {}]
    return {"estado":("OK" if useful else "SIN_DATOS_UTILES") if r.get("status")=="ok" else str(r.get("status","unknown")).upper(),
            "raza":record.get("name"),"campos_utiles":sorted(useful),
            "muestra":{k:record[k] for k in ("life_span","temperament","energy","grooming","trainability","good_with_children","min_life_expectancy","max_life_expectancy") if k in useful}}

def lomitos():
    x=public_json("https://lomitos.mx/api/publica/v1/mascotas?especie=perro&por_pagina=5&pagina=1")
    rows=x.get("data")
    if not isinstance(rows,list):
        return {"estado":"FORMATO_INESPERADO"}
    valid=[d for d in rows if isinstance(d,dict) and d.get("especie")=="perro" and isinstance(d.get("url"),str) and d["url"].startswith("https://")]
    return {"estado":"OK" if valid else "SIN_RESULTADOS" if not rows else "SIN_DATOS_UTILES",
            "registros_muestra":len(rows),"fichas_utiles":len(valid),
            "total_declarado":x.get("paginacion",{}).get("total"),
            "campos_muestra":sorted(valid[0]) if valid else [],
            "muestra":[{"nombre":d.get("nombre"),"raza":d.get("raza"),"ciudad":(d.get("refugio") or {}).get("ciudad"),"url":d.get("url")} for d in valid[:3]]}

def food():
    key=os.environ.get("SERPAPI_KEY","").strip()
    if not key:return {"estado":"NO_KEY"}
    rows=shopping("croquetas perro adulto 15 kg México",key)
    return {"estado":"OK" if rows else "SIN_RESULTADOS","ofertas_utiles":len(rows),
            "muestra":[{k:d.get(k) for k in ("title","store","price","currency","kg")} for d in rows[:3]]}

def listings():
    key=os.environ.get("SERPAPI_KEY","").strip()
    if not key:return {"estado":"NO_KEY"}
    rows=search_publications("Golden Retriever","Mexicali","mx","sale",key)["results"]
    return {"estado":"OK" if rows else "SIN_RESULTADOS","resultados_web":len(rows),
            "con_menciones_precio":sum(bool(d["price_mentions"]) for d in rows),
            "muestra":[{k:d.get(k) for k in ("title","source","price_mentions")} for d in rows[:3]],
            "aviso":"Resultados web no verifican venta, disponibilidad ni precio real del perro."}

def verify(label, fn):
    print("Consultando "+label+"...",flush=True)
    try:
        result=fn()
    except HTTPError as exc:
        result={"estado":"DENIED" if exc.code in (401,403) else "QUOTA" if exc.code==429 else "ERROR_HTTP","http":exc.code}
    except (URLError,TimeoutError):
        result={"estado":"ERROR_CONEXION"}
    except Exception as exc:
        # Never print exception messages: they may contain URLs with credentials.
        result={"estado":"ERROR_RESPUESTA","tipo":type(exc).__name__}
    print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
    return result

def main():
    print("PETMATCH | VERIFICACION REAL DE APIS")
    print(datetime.now(timezone.utc).isoformat())
    tests=[("Dog API v2",dogapi),("The Dog API",lambda:breed("dog")),
           ("API Ninjas",lambda:breed("ninjas")),("Lomitos",lomitos),
           ("SerpApi Shopping (alimentos)",food),("SerpApi Google (publicaciones)",listings)]
    results={name:verify(name,fn) for name,fn in tests}
    print("\nRESUMEN")
    for name,result in results.items():
        print(name+": "+result["estado"])
    print("OK = respuesta con datos útiles de la muestra; no valida todo el catálogo.")
    print("SIN_RESULTADOS no implica error de conexión. NO_KEY indica clave ausente.")
    print("No se han mostrado claves. Comparte este resumen y las muestras.")
    return 0 if all(r["estado"]=="OK" for r in results.values()) else 1

if __name__=="__main__":
    raise SystemExit(main())
