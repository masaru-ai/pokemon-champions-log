#!/bin/bash
# 使用率データ(usage.js)等を元プロジェクトから取り込み、GitHub Pages に反映する。
# 元 pokemon-champions の build-usage.js(週次launchd)が usage.js を更新 → 本スクリプトで同期＆push。
set -e
SRC="/Users/masaru/Projects/pokemon-champions"
DST="/Users/masaru/Projects/pokemon-champions-log"
for f in champdata.js movedata.js usage.js; do
  cp -f "$SRC/$f" "$DST/data/$f"
done
cd "$DST"
if ! git diff --quiet -- data; then
  printf '{"v":"%s"}\n' "$(date +%Y%m%d%H%M%S)" > version.json   # 開いているサイトへ自動更新を通知
  git add data version.json
  git commit -m "chore: データ更新 ($(date +%Y-%m-%d))"
  git push
  echo "更新を公開しました。"
else
  echo "変更なし。"
fi
