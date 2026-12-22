#!/bin/sh
# npm test: проверка типов и тесты идут разом.
# Файлы делят один процесс: движок грузится один раз на всех, а не заново для каждого. Процессов — по ядру.
files=$(ls test/*.test.ts) || exit 2
parts=$(node -p 'os.availableParallelism()')
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
tsc -p . --incremental --tsBuildInfoFile node_modules/.cache/tsc.tsbuildinfo &
types=$!
part=1
while [ "$part" -le "$parts" ]; do
  # shellcheck disable=SC2086
  { node --disable-warning=ExperimentalWarning --test-reporter=dot --test-reporter-destination=stdout --test-reporter=tap --test-reporter-destination="$logs/$part.tap" \
    scripts/together.mjs "$part/$parts" $files > "$logs/$part" 2>&1; echo $? > "$logs/$part.code"; } &
  part=$((part + 1))
done
wait $types; badTypes=$?
wait
failed=0
# Видны только упавшие тесты и ошибки мимо тестов; итог — по всем частям.
part=1
while [ "$part" -le "$parts" ]; do
  [ "$(cat "$logs/$part.code")" = 0 ] || { cat "$logs/$part"; grep '^# Error' "$logs/$part.tap"; failed=1; }
  part=$((part + 1))
done
awk '$2 == "tests" { all += $3 } $2 == "fail" { bad += $3 } END { print "Тестов: " all + 0 ", упало: " bad + 0 }' "$logs"/*.tap
[ $badTypes = 0 ] || { echo "Проверка типов не прошла" >&2; failed=1; }
exit $failed
