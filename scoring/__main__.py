"""How the website runs the scoring on a laptop: a question goes in, the answer comes out, both as JSON."""
import json
import sys

from scoring.service import answer

print(json.dumps(answer(json.loads(sys.stdin.buffer.read()))))
