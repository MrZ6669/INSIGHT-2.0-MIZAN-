"""Replay the four demo scenarios end to end (resets demo data first). Usage: python scripts/replay_demo.py [runs]"""
import subprocess
import sys

runs = int(sys.argv[1]) if len(sys.argv) > 1 else 1
for i in range(runs):
    print(f"\n######## replay {i + 1}/{runs}")
    code = subprocess.call(["docker", "compose", "exec", "-T", "app", "python", "-m", "app.replay"])
    if code:
        sys.exit(code)
