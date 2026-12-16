#!/bin/sh
# npm run test:mod -- <имя>: tsc и тесты test/<имя>*.test.ts
set -e
[ -n "$1" ] || { echo "Нужно имя модуля: npm run test:mod -- army" >&2; exit 2; }
files=$(ls test/"$1"*.test.ts 2>/dev/null) || true
[ -n "$files" ] || { echo "Нет тестов test/$1*.test.ts" >&2; exit 2; }
tsc -p .
# shellcheck disable=SC2086
node --disable-warning=ExperimentalWarning --test $files
