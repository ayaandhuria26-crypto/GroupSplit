"""How the website runs the scoring once it is online, at /api/score.

On a laptop the site starts `python -m scoring` instead. Both give the same answers.
"""
import hmac
import json
import os
import sys
import traceback
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from scoring.service import answer


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        # Only the website may ask. Both know the same secret.
        secret = os.environ.get("CRON_SECRET", "").strip()
        given = self.headers.get("Authorization", "")
        if not secret or not hmac.compare_digest(given.encode(), f"Bearer {secret}".encode()):
            self.reply(401, {"error": "unauthorized"})
            return

        try:
            size = int(self.headers.get("Content-Length", 0))
            result = answer(json.loads(self.rfile.read(size)))
        except Exception:
            traceback.print_exc()
            self.reply(500, {"error": "scoring_failed"})
            return
        self.reply(200, result)

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
