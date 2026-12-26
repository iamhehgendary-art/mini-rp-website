from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
ROOT = "."
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        parts = urlsplit(self.path)
        path = Path(self.translate_path(parts.path))
        if not path.exists() and not parts.path.endswith("/"):
            if Path(str(path) + ".html").is_file():
                query = f"?{parts.query}" if parts.query else ""
                self.path = parts.path + ".html" + query
        super().do_GET()
    def send_error(self, code, message=None, explain=None):
        if code == 404:
            error_page = ROOT / "404.html"
            if error_page.is_file():
                content = error_page.read_bytes()
                self.send_response(404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return
        super().send_error(code, message, explain)
HTTPServer(("0.0.0.0", 80), Handler).serve_forever()
