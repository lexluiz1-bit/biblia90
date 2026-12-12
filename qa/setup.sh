# Prepara uma sessão nova para rodar os testes da IA simulada (sem livro protegido: roda sem texto bíblico importado)
REPO=$(cd "$(dirname "$0")/.." && pwd)
[ -e /home/claude/qa ] || ln -s "$REPO/qa" /home/claude/qa
[ -e /home/claude/biblia90 ] || ln -s "$REPO" /home/claude/biblia90
python3 -c "import playwright" 2>/dev/null || pip install -q playwright --break-system-packages
[ -x /usr/bin/google-chrome ] || python3 -m playwright install chromium >/dev/null 2>&1 || true
bash "$REPO/qa/srv.sh"; curl -s -o /dev/null -w "servidor: %{http_code}\n" localhost:8766/index.html
