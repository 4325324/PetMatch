"""Persistent snapshot of the public Dog API v2 only. No private API responses.
Run explicitly to refresh: python tools/build_knowledge.py
The local server also invokes ensure_snapshot() once when the snapshot is missing.
"""
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT = ROOT / "data" / "knowledge.json"
BASE = "https://dogapi.dog/api/v2/breeds"

def read_page(page):
    url = BASE + "?" + urlencode({"page[size]":100, "page[number]":page})
    req = Request(url, headers={"Accept":"application/json","User-Agent":"PetMatchExpert/1.0"})
    with urlopen(req, timeout=20) as res:
        raw = res.read(12_000_001)
    if len(raw)>12_000_000:
        raise ValueError("Página demasiado grande")
    return json.loads(raw)

def collect(get_page=read_page):
    rows, expected, last = {}, None, None
    for page in range(1,101):
        data = get_page(page)
        items = data.get("data")
        meta = data.get("meta",{}).get("pagination",{})
        total, current, final = meta.get("records"),meta.get("current"),meta.get("last")
        if not isinstance(items,list) or not items or type(total) is not int or total<=0 or current!=page or type(final) is not int or not page<=final<=100:
            raise ValueError("Paginación inesperada")
        if expected is not None and (expected!=total or last!=final):
            raise ValueError("El catálogo cambió durante la descarga")
        expected,last=total,final
        for row in items:
            if not isinstance(row,dict):
                raise ValueError("Registro inválido")
            a=row.get("attributes")
            ident=row.get("id")
            if not isinstance(a,dict) or not isinstance(ident,str) or not ident or not isinstance(a.get("name"),str) or not a["name"].strip() or ident in rows:
                raise ValueError("Registro sin identidad o duplicado")
            # Keep the public breed record and its original references and image credits.
            rows[ident]={"id":ident,"type":"breed","attributes":a}
        if page==last:
            break
    if len(rows)!=expected:
        raise ValueError("Catálogo incompleto")
    return {"schema":1,"source":"Dog API v2","source_url":BASE,"license":"MIT",
            "date":datetime.now(timezone.utc).isoformat(),"count":len(rows),"records":list(rows.values())}

def valid_snapshot(path=SNAPSHOT):
    try:
        with path.open(encoding="utf-8") as f:
            data=json.load(f)
        rows=data.get("records")
        return data.get("schema")==1 and data.get("source_url")==BASE and isinstance(rows,list) and len(rows)>0 and len(rows)==data.get("count") and all(isinstance(r.get("id"),str) and isinstance(r.get("attributes",{}).get("name"),str) for r in rows) and len({r["id"] for r in rows})==len(rows)
    except (OSError,ValueError,TypeError,AttributeError):
        return False

def build(path=SNAPSHOT,get_page=read_page):
    data=collect(get_page)
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=None
    try:
        with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=path.parent,delete=False,suffix=".tmp") as f:
            temp=Path(f.name)
            json.dump(data,f,ensure_ascii=False,separators=(",",":"),allow_nan=False)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp,path)
    finally:
        if temp and temp.exists():
            temp.unlink()
    return data["count"]

def ensure_snapshot():
    if valid_snapshot():
        print("Base de conocimiento pública local: disponible",flush=True)
        return True
    print("Preparando base de conocimiento pública local (primera ejecución)...",flush=True)
    try:
        n=build()
        print(f"Base local guardada: {n} razas.",flush=True)
        return True
    except Exception as exc:
        print("No fue posible generar la base local: "+type(exc).__name__+". Se conserva el catálogo previo si existe.",flush=True)
        return False

if __name__=="__main__":
    try:
        print(f"Base local actualizada: {build()} razas. Archivo data/knowledge.json.")
    except Exception as exc:
        print("No se actualizó la base: "+type(exc).__name__)
        raise SystemExit(1)
