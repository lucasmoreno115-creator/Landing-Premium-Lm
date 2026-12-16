"""Local test server simulates the single /* rule in Cloudflare Pages _headers."""
import sys,pathlib,http.server,functools
root=pathlib.Path(sys.argv[1])
lines=(root/'_headers').read_text().splitlines()
assert lines[0]=='/*'
headers=dict(line.strip().split(': ',1) for line in lines[1:] if line.strip())
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for k,v in headers.items():self.send_header(k,v)
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1',8770),functools.partial(Handler,directory=str(root))).serve_forever()
