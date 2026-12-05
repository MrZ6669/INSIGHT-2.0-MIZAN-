#!/usr/bin/env bash
# preflight.sh — checks the demo laptop before Claude Code starts building.
# Run inside WSL2 (Ubuntu), from the repo root, as your normal user:  bash preflight.sh
# It never prints secrets. It only reads whether .env has a non-empty GEMINI_API_KEY line.

OLLAMA_URL="${OLLAMA_URL:-http://127.0.0.1:11434}"
OLLAMA_MODEL="${OLLAMA_MODEL:-qwen3.5:4b}"
PASS=0; WARN=0; FAIL=0
ok()   { echo "  [PASS] $1"; PASS=$((PASS+1)); }
warn() { echo "  [WARN] $1"; WARN=$((WARN+1)); }
bad()  { echo "  [FAIL] $1"; FAIL=$((FAIL+1)); }
has()  { command -v "$1" >/dev/null 2>&1; }

echo "== System"
if grep -qi microsoft /proc/version 2>/dev/null; then ok "Running inside WSL"; else warn "Not WSL (fine on native Linux/macOS)"; fi
if [ "$(id -u)" -eq 0 ]; then bad "Running as root: use your normal user (Claude Code refuses bypass mode as root anyway)"; else ok "Normal user: $(whoami)"; fi
case "$PWD" in /mnt/*) warn "Repo is on the Windows drive ($PWD). Move it to ~/ for speed and sandboxing";; *) ok "Repo on Linux filesystem: $PWD";; esac
MEM_GB=$(awk '/MemTotal/ {printf "%d", $2/1024/1024}' /proc/meminfo)
echo "  RAM visible to WSL: ${MEM_GB} GB · CPU cores: $(nproc)"
if [ "$MEM_GB" -ge 12 ]; then ok "RAM ok for qwen3.5:4b + app"; else warn "Low RAM for WSL: raise memory= in %UserProfile%\\.wslconfig, or use qwen3.5:2b"; fi
DISK_GB=$(df -BG --output=avail "$HOME" | tail -1 | tr -dc '0-9')
if [ "${DISK_GB:-0}" -ge 25 ]; then ok "Free disk: ${DISK_GB} GB"; else warn "Free disk only ${DISK_GB} GB (models + images need ~15-25 GB)"; fi
if has nvidia-smi && nvidia-smi >/dev/null 2>&1; then
  VRAM=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits | head -1)
  ok "NVIDIA GPU visible in WSL (${VRAM} MiB VRAM)"
  [ "${VRAM:-0}" -ge 8000 ] && echo "        → qwen3.5:9b is an option (run scripts/bench_local.py first)"
else warn "No NVIDIA GPU visible: the local model runs on CPU (use qwen3.5:4b, keep prompts short)"; fi

echo "== Tools"
if has python3; then
  PYV=$(python3 -c 'import sys;print(f"{sys.version_info.major}.{sys.version_info.minor}")')
  python3 -c 'import sys;sys.exit(0 if sys.version_info>=(3,11) else 1)' && ok "Python $PYV" || bad "Python $PYV (need 3.11+)"
else bad "python3 missing"; fi
has git && ok "git $(git --version | awk '{print $3}')" || bad "git missing"
if has node; then
  NODEV=$(node -p 'process.versions.node.split(".")[0]')
  [ "$NODEV" -ge 20 ] && ok "Node.js $(node --version) (React/Vite)" || bad "Node.js $(node --version): need 20 or 22 LTS (use nvm inside WSL)"
  case "$(command -v node)" in /mnt/*) bad "node comes from Windows (/mnt/...): install Node inside WSL with nvm";; esac
else bad "Node.js missing in WSL: install nvm, then nvm install 22"; fi
has npm && ok "npm $(npm --version)" || bad "npm missing"
has pre-commit && ok "pre-commit" || warn "pre-commit missing (pip install pre-commit)"
has gitleaks && ok "gitleaks" || warn "gitleaks missing (or run it via pre-commit hook)"
has claude && ok "Claude Code $(claude --version 2>/dev/null | head -1)" || bad "Claude Code missing (curl -fsSL https://claude.ai/install.sh | bash)"
has bwrap && ok "bubblewrap (Claude Code sandbox)" || warn "bubblewrap missing: sudo apt install bubblewrap socat"
has socat && ok "socat (Claude Code sandbox)" || warn "socat missing: sudo apt install bubblewrap socat"

echo "== Docker"
if has docker && docker info >/dev/null 2>&1; then
  ok "Docker reachable from WSL"
  docker compose version >/dev/null 2>&1 && ok "docker compose available" || bad "docker compose missing"
  DMEM=$(docker info --format '{{.MemTotal}}' 2>/dev/null); [ -n "$DMEM" ] && echo "  Docker memory: $((DMEM/1024/1024/1024)) GB"
  docker volume inspect ollama_models >/dev/null 2>&1 && ok "Volume ollama_models exists (models pre-pulled here)" || warn "Volume ollama_models not found (see setup step 1)"
  docker image inspect mysql:8.4 >/dev/null 2>&1 && ok "Image mysql:8.4 pulled" || warn "Image mysql:8.4 not pulled yet: docker pull mysql:8.4"
  docker image inspect node:22-alpine >/dev/null 2>&1 && ok "Image node:22-alpine pulled" || warn "Image node:22-alpine not pulled yet: docker pull node:22-alpine"
  docker image inspect python:3.12-slim >/dev/null 2>&1 && ok "Image python:3.12-slim pulled" || warn "Image python:3.12-slim not pulled yet: docker pull python:3.12-slim"
  if (ss -ltn 2>/dev/null || netstat -ltn 2>/dev/null) | grep -qE '[:.]3306\b'; then warn "Port 3306 already in use (a local MySQL/XAMPP?): stop it or map MySQL to 127.0.0.1:3307"; fi
else bad "Docker not reachable: Docker Desktop → Settings → Resources → WSL integration → enable this distro"; fi

echo "== Local model (Ollama at $OLLAMA_URL)"
if has curl && curl -s -m 5 "$OLLAMA_URL/api/tags" >/tmp/ollama_tags.json 2>/dev/null; then
  ok "Ollama answers"
  if grep -q "\"${OLLAMA_MODEL}\"" /tmp/ollama_tags.json; then ok "Model $OLLAMA_MODEL is present"; else bad "Model $OLLAMA_MODEL not pulled yet"; fi
  START=$(date +%s)
  RESP=$(curl -s -m 180 "$OLLAMA_URL/api/chat" -d "{\"model\":\"$OLLAMA_MODEL\",\"stream\":false,\"think\":false,\"format\":{\"type\":\"object\",\"properties\":{\"type\":{\"type\":\"string\"},\"language\":{\"type\":\"string\"}},\"required\":[\"type\",\"language\"]},\"options\":{\"temperature\":0},\"messages\":[{\"role\":\"user\",\"content\":\"Classify this request. Return JSON with type and language. Request: Bonjour, je vous envoie les factures du mois pour la déclaration TVA.\"}]}")
  SECS=$(( $(date +%s) - START ))
  if echo "$RESP" | python3 -c 'import sys,json;m=json.load(sys.stdin)["message"]["content"];d=json.loads(m);assert "type" in d' 2>/dev/null; then
    ok "Structured JSON answer in ${SECS}s (cold start included)"
    [ "$SECS" -gt 60 ] && warn "Slow: consider qwen3.5:2b, a GPU, or fewer local calls"
  else bad "No valid JSON from the model (check model name, think=false support, Ollama version)"; fi
else warn "Ollama not reachable on $OLLAMA_URL (fine if it only runs on the internal Docker network; test from the app container)"; fi

echo "== Repo hygiene"
if [ -f .env ]; then
  grep -qE '^GEMINI_API_KEY=.+' .env && ok ".env has GEMINI_API_KEY (value not shown)" || warn ".env has no GEMINI_API_KEY"
  grep -qE '^GEMINI_MODEL=.+' .env && ok ".env has GEMINI_MODEL" || warn ".env has no GEMINI_MODEL (copy the exact id from AI Studio)"
  for V in MYSQL_ROOT_PASSWORD MYSQL_APP_PASSWORD MYSQL_GATEWAY_PASSWORD APP_SECRET_KEY ACCOUNTANT_PASSWORD; do
    grep -qE "^${V}=.+" .env && ok ".env has $V (value not shown)" || warn ".env has no $V"
  done
else warn ".env not created yet (copy .env.example and fill it yourself)"; fi
if [ -f .gitignore ] && grep -qxE '\.env' .gitignore; then ok ".env is git-ignored"; else bad ".gitignore must contain a line: .env"; fi
[ -f CLAUDE.md ] && ok "CLAUDE.md present" || warn "CLAUDE.md missing at repo root"
[ -f docs/MASTER_PROMPT.md ] && ok "docs/MASTER_PROMPT.md present" || warn "docs/MASTER_PROMPT.md missing"
[ -f .claude/settings.json ] && ok ".claude/settings.json present" || warn ".claude/settings.json missing"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git ls-files --error-unmatch .env >/dev/null 2>&1; then bad ".env is TRACKED by git: git rm --cached .env"; fi

echo
echo "Result: $PASS pass · $WARN warn · $FAIL fail"
[ "$FAIL" -eq 0 ] && echo "Ready for Claude Code." || echo "Fix the FAIL lines first."
