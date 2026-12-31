#!/bin/sh
cd "$(dirname "$0")" || exit 1
node -e "require('node:sqlite')" >/dev/null 2>&1 || { echo "لازم Node.js نسخة 22.13 أو أجدد. نزّل نسخة LTS من https://nodejs.org وافتح الملف من جديد."; read -r _; exit 1; }
exec node --no-warnings server/index.js --open "$@"
