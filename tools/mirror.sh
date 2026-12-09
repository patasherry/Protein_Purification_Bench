#!/usr/bin/env bash
# Run by the code map workflow after a push to main: src/ (once it is on main) and docs/CODEMAP.md follow the HTML.
set -u
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for try in 1 2 3 4 5; do
  git fetch -q origin main && git reset -q --hard FETCH_HEAD && git clean -fdq -- src || exit 1
  bad=0
  if [ -d src ] && ! node tools/build.js --split; then bad=1; git checkout -q -- src; git clean -fdq -- src; fi
  if node tests/tools/codemap.js --write; then git add -A -- docs/CODEMAP.md; else bad=1; git checkout -q -- docs/CODEMAP.md; fi
  [ -d src ] && git add -A -- src
  if git diff --cached --quiet; then echo "up to date"; exit $bad; fi
  git commit -qm "Code map and src/ after the latest app change"
  if git push -q origin HEAD:main; then exit $bad; fi
  echo "main moved, try $try"; sleep $((RANDOM % 5 + 1))
done
exit 1
