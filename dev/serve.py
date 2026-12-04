"""Локальный стенд: раздаёт dist/ и подставляет dev/harness.html на любой путь /ru/...
Запуск из корня проекта: python3 dev/serve.py   (после npm run build; порт 4173)."""
import http.server, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
HARNESS = os.path.join(ROOT, 'dev', 'harness.html')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4173


class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return HARNESS if path.startswith('/ru/') else super().translate_path(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


os.chdir(DIST)  # npm run build очищает dist: после каждой сборки перезапускайте сервер
print(f'стенд: http://127.0.0.1:{PORT}/ru/main/dashboard/page/index')
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
