#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== 1. Сборка веб-ядра ByteOS v2.0 (multi-file dist для .exe) ==="
cd "$ROOT_DIR/web"
npm run build

echo "=== 2. Сборка автономного однофайлового ByteOS-WinLab-v2.html ==="
npm run build:single

echo "=== 3. Копирование dist в desktop/dist ==="
rm -rf "$ROOT_DIR/desktop/dist"
cp -r "$ROOT_DIR/web/dist" "$ROOT_DIR/desktop/dist"

echo "=== 4. Кросс-компиляция нативного Windows .exe (GOOS=windows GOARCH=amd64) ==="
mkdir -p "$ROOT_DIR/release"
cd "$ROOT_DIR/desktop"
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build \
  -trimpath \
  -ldflags="-s -w -H=windowsgui" \
  -o "$ROOT_DIR/release/ByteOS-WinLab-v2.exe" .

cp "$ROOT_DIR/web/dist-single/index.html" "$ROOT_DIR/release/ByteOS-WinLab-v2.html"

ls -lh "$ROOT_DIR/release/ByteOS-WinLab-v2.exe" "$ROOT_DIR/release/ByteOS-WinLab-v2.html"
echo "✅ Сборка ByteOS v2.0 успешно завершена!"
