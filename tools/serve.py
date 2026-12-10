"""Servidor local opcional para búsquedas nuevas; la clave nunca llega al navegador."""
import json
import os
import time
from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from update_prices import shopping

ROOT = Path(__file__).resolve().parent.parent
KEY = os.environ.get("SERPAPI_KEY", "").strip()
PORT = 8000
ORIGINS = {f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}"}
last_request = 0.0

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def allowed_static(self):
        p = urlsplit(self.path).path
        return p in ("/", "/index.html", "/data/prices.json") or (
            p.startswith(("/js/", "/css/", "/tests/")) and
            "%" not in p and ".." not in p and "\\" not in p and
            Path(p).suffix in (".mjs", ".js", ".css", ".html")
        )

    def do_GET(self):
        if not self.allowed_static():
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        if not self.allowed_static():
            self.send_error(404)
            return
        super().do_HEAD()

    def respond(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        global last_request
        if self.path != "/api/prices":
            return self.respond(404, {"error": "Ruta no disponible"})
        if self.headers.get("Origin") not in ORIGINS or self.headers.get("X-PetMatch") != "prices":
            return self.respond(403, {"error": "Consulta local no autorizada"})
        if not KEY:
            return self.respond(503, {"error": "Falta configurar SERPAPI_KEY en la terminal."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2048:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            query = data.get("query") if isinstance(data, dict) else None
            if not isinstance(query, str) or not 3 <= len(query.strip()) <= 180:
                raise ValueError()
        except (ValueError, TypeError):
            return self.respond(400, {"error": "Búsqueda inválida."})
        if time.monotonic() - last_request < 2:
            return self.respond(429, {"error": "Espera unos segundos antes de consultar de nuevo."})
        last_request = time.monotonic()
        try:
            offers = shopping(query.strip() + " México", KEY, fresh=True)
            return self.respond(200, {"offers": offers})
        except Exception:
            # No revelar URLs, errores del proveedor ni credenciales.
            return self.respond(502, {"error": "No se pudo consultar el proveedor; revisa conexión, clave y cuota."})

if __name__ == "__main__":
    print("PetMatch local: http://localhost:8000")
    print("Búsquedas de precios: " + ("clave configurada" if KEY else "sin clave; disponible búsqueda manual"))
    HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
