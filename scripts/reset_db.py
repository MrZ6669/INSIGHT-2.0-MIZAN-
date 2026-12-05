"""Reset the demo data (insight schema) inside the running app container. The audit log is kept."""
import subprocess
import sys

sys.exit(subprocess.call(["docker", "compose", "exec", "-T", "app", "python", "-m", "app.admin", "reset"]))
