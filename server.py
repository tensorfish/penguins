#!/usr/bin/env python3
"""Minimal threaded static HTTP server for Little Penguin Mural Sandbox."""
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "4500"))
HOST = os.environ.get("HOST", "0.0.0.0")


class SandboxHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write(f"[penguin-sandbox] {self.address_string()} - {fmt % args}\n")
        sys.stdout.flush()


if __name__ == "__main__":
    httpd = ThreadingHTTPServer((HOST, PORT), SandboxHandler)
    print(f"Little Penguin Mural Sandbox serving {ROOT} on http://{HOST}:{PORT}", flush=True)
    httpd.serve_forever()
