#!/usr/bin/env bash
# Собирает сайт для GitHub Pages в _site/: стенд (сравнение, генератор, разметка) + исходники по старым путям.
# Локально: npm install && bash scripts/build-site.sh && npx serve _site
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site && mkdir -p _site/atlas _site/grid
git archive HEAD | tar -x -C _site            # старые ссылки вида packages/atlas/ продолжают работать
npm run build -w @imp/atlas
npm run build -w @imp/gridtools
atlas=$(ls packages/atlas/Atlas-*.html | sort -V | tail -1)
cp "$atlas" _site/atlas/index.html
cp packages/atlas/reference.png _site/atlas/
cp packages/gridtools/dist/markup.html _site/grid/index.html
cp site/*.html _site/
printf '{"sha":"%s","date":"%s","atlas":"%s"}\n' "${GITHUB_SHA:-$(git rev-parse HEAD)}" "$(date -u +%FT%TZ)" "$(basename "$atlas")" > _site/version.json
touch _site/.nojekyll
du -sh _site
