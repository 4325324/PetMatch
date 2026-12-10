"""Persistent snapshot of the public Dog API v2 only. No private API responses.
Run explicitly to refresh: python tools/build_knowledge.py
The local server also invokes ensure_snapshot() once when the snapshot is missing.
"""
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit, parse_qs
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT = ROOT / "data" / "knowledge.json"
BASE = "https://dogapi.dog/api/v2/breeds"

def read_page(page):
    url = BASE + "?" + urlencode({"page[size]":1000, "page[number]":page})
    req = Request(url, headers={"Accept":"application/json","User-Agent":"PetMatchExpert/1.0"})
    with urlopen(req, timeout=20) as res:
        raw = res.read(12_000_001)
    if len(raw)>12_000_000:
        raise ValueError("Página demasiado grande")
    return json.loads(raw)

def page_number(value):
    if type(value) is int and value > 0:
        return value
    if isinstance(value,str):
        if value.isascii() and value.isdecimal() and len(value)<=8:
            n=int(value)
            return n if n>0 else None
        u=urlsplit(value)
        if u.scheme=="https" and u.netloc=="dogapi.dog" and u.path=="/api/v2/breeds":
            values=parse_qs(u.query).get("page[number]",[])
            if len(values)==1 and values[0].isascii() and values[0].isdecimal() and len(values[0])<=8:
                return int(values[0]) or None
    return None

def collect(get_page=read_page):
    rows, expected, last = {}, None, None
    for page in range(1,101):
        data=get_page(page)
        if not isinstance(data,dict):
            raise ValueError("Respuesta sin objeto JSON")
        items=data.get("data")
        meta=data.get("meta",{})
        meta=meta.get("pagination",{}) if isinstance(meta,dict) else {}
        if not isinstance(meta,dict):
            meta={}
        links=data.get("links",{})
        if not isinstance(links,dict):
            links={}
        total=page_number(meta.get("records"))
        current=page_number(meta.get("current")) or page_number(links.get("current"))
        final=page_number(meta.get("last")) or page_number(links.get("last"))
        following=page_number(meta.get("next")) or page_number(links.get("next"))
        if not isinstance(items,list) or not items:
            raise ValueError(f"Página {page}: sin registros")
        if current is not None and current!=page:
            raise ValueError(f"Página {page}: proveedor devolvió página {current}")
        if total is not None:
            if expected is not None and expected!=total:
                raise ValueError(f"Página {page}: total cambió de {expected} a {total}")
            expected=total
        if final is not None:
            if not page<=final<=100 or (last is not None and final!=last):
                raise ValueError(f"Página {page}: última página inconsistente ({final})")
            last=final
        for row in items:
            if not isinstance(row,dict):
                raise ValueError(f"Página {page}: registro inválido")
            a=row.get("attributes")
            ident=row.get("id")
            if not isinstance(a,dict) or not isinstance(ident,str) or not ident or not isinstance(a.get("name"),str) or not a["name"].strip():
                raise ValueError(f"Página {page}: registro sin identidad válida")
            if ident in rows:
                raise ValueError(f"Página {page}: identidad duplicada")
            rows[ident]={"id":ident,"type":"breed","attributes":a}
        print(f"Página {page}: {len(items)} razas; acumulado {len(rows)} de {expected if expected is not None else 'total no declarado'}",flush=True)
        if expected is not None and len(rows)>expected:
            raise ValueError("El total descargado supera al declarado")
        if expected is not None and len(rows)==expected:
            if following is not None or (last is not None and page<last):
                raise ValueError("El proveedor anuncia páginas extra pese a alcanzar el total")
            break
        if following is not None and following!=page+1:
            raise ValueError(f"Página {page}: siguiente página inesperada")
        if following is None and (last is None or page>=last):
            if expected is not None and len(rows)<expected:
                # Some responses omit pagination links; continue until declared total.
                continue
            break
    if expected is None:
        raise ValueError("El proveedor no declaró el total; no se puede certificar la descarga")
    if len(rows)!=expected:
        raise ValueError(f"Catálogo incompleto: {len(rows)} de {expected}")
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
        print("No fue posible generar la base local: "+type(exc).__name__+(": "+str(exc) if isinstance(exc,ValueError) else "")+". Se conserva el catálogo previo si existe.",flush=True)
        return False

if __name__=="__main__":
    try:
        print(f"Base local actualizada: {build()} razas. Archivo data/knowledge.json.")
    except Exception as exc:
        print("No se actualizó la base: "+type(exc).__name__+(": "+str(exc) if isinstance(exc,ValueError) else ""))
        raise SystemExit(1)
