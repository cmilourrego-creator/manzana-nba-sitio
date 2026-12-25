import http.server, json, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        body = s.rfile.read(int(s.headers.get('Content-Length', 0))).decode()
        auth = s.headers.get('Authorization', '')
        ok_path = s.path == '/repos/cmilourrego-creator/manzana-nba-sitio/actions/workflows/og-partidos.yml/dispatches'
        open('peticiones.log', 'a').write(json.dumps({'path_ok': ok_path, 'auth': auth[:13] + '…', 'body': body}) + '\n')
        cod = 204 if auth == 'Bearer clave-buena' and ok_path else 401
        s.send_response(cod); s.end_headers()
    def log_message(s, *a): pass
http.server.HTTPServer(('127.0.0.1', 8799), H).serve_forever()
