#!/bin/sh
# Кладёт в dist/ страницу и картинки. Своих картинок у полигона нет: полки, флаги, шрифты, звуки — из app, лес и холм — из atlas.
set -e
cd "$(dirname "$0")/.."
mkdir -p dist/art/land dist/art/shell dist/sounds
cp index.html battle.css dist/
cp -r ../app/art/economy/regiments ../app/art/flags dist/art/
cp -r ../app/fonts dist/
for name in wood cloth parch btn medal; do cp ../app/art/shell/$name.webp dist/art/shell/; done
for name in firs-a firs-b firs-sparse hillock; do cp ../atlas/assets/sprites/$name.webp dist/art/land/; done
for name in cannon clash steps drum horn victory; do cp ../app/sounds/$name.mp3 dist/sounds/; done
