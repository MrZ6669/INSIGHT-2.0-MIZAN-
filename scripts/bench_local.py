"""Benchmark the local model (Ollama) on the demo e-mails. Usage: python scripts/bench_local.py [rounds]"""
import subprocess
import sys

sys.exit(subprocess.call(["docker", "compose", "exec", "-T", "app", "python", "-m", "app.bench", *sys.argv[1:2]]))
