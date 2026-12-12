# Sobe o servidor local do app na porta 8766 (usa a cópia de trabalho se existir, senão a raiz do repositório)
REPO=$(cd "$(dirname "$0")/.." && pwd); SITE=/home/claude/plan/merge; [ -f "$SITE/index.html" ] || SITE="$REPO"
curl -s -o /dev/null localhost:8766/index.html || { cd "$SITE" && (nohup setsid python3 -m http.server 8766 > /tmp/srv.log 2>&1 < /dev/null &); sleep 1; }
