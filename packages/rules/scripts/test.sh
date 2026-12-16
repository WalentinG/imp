#!/bin/sh
# npm test | npm run test:fast | npm run test:mod -- <имя>
# Проверка типов и тесты идут разом; файлы тестов — по одному на ядро.
case "$1" in
  all) files=$(ls test/*.test.ts) ;;
  fast) files=$(ls test/*.test.ts | grep -v -e '^test/stage' -e '^test/journals') ;; # без партий-приёмок и сверки журналов
  mod)
    [ -n "$2" ] || { echo "Нужно имя модуля: npm run test:mod -- army" >&2; exit 2; }
    files=$(ls test/"$2"*.test.ts 2>/dev/null)
    [ -n "$files" ] || { echo "Нет тестов test/$2*.test.ts" >&2; exit 2; } ;;
  *) echo "test.sh all | fast | mod <имя>" >&2; exit 2 ;;
esac
tsc -p . --incremental --tsBuildInfoFile node_modules/.cache/tsc.tsbuildinfo &
types=$!
# shellcheck disable=SC2086
node --disable-warning=ExperimentalWarning --test --test-concurrency="$(node -p 'os.availableParallelism()')" $files
tests=$?
wait $types || { echo "Проверка типов не прошла" >&2; exit 1; }
exit $tests
