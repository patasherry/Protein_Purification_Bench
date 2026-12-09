#!/usr/bin/env bash
# Run by the code map workflow after a push to main: src/ (once it is on main) and docs/CODEMAP.md follow the HTML.
set -u
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
A=protein-purification-bench.html
# The newest commit on main's first-parent line whose src/, joined, is its HTML: where the two last agreed. If src/ arrived out of
# step (part 4 merged after the HTML moved), the commit where it arrived: src/ then counts as edited only if it changed since.
in_step() {
  local c last=
  for c in $(git rev-list --first-parent -n 50 HEAD); do
    git cat-file -e "$c:src" 2>/dev/null || { [ -n "$last" ] && echo "$last"; [ -n "$last" ]; return; }
    cmp -s <(git ls-tree --name-only "$c" src/ | LC_ALL=C sort | while read -r f; do git show "$c:$f"; done) <(git show "$c:$A") && { echo "$c"; return 0; }
    last=$c
  done
  return 1
}
# 0: src/ has edits the HTML lacks since the two last agreed (or that cannot be judged), so it must not be overwritten. 1: it may follow the HTML.
# Plain node tools/build.js cannot settle this on main, where it takes the HTML's side: the edit has to reach the HTML by hand.
# Judged from the last agreement, not from the commit before this push: after a red run, that commit already holds the unbuilt edit.
src_edit_kept() {
  local b d r
  b=$(in_step) || { echo "no commit in the last 50 has src/ and the HTML in step"; return 0; }
  d=$(mktemp -d) && git worktree add -q --detach "$d/w" "$b" || { echo "could not check src/ against $b"; return 0; }
  rm -rf "$d/w/src" && cp -R src "$d/w/src" && cp "$A" "$d/w/" && PPB_ROOT="$d/w" node tools/build.js --stale >/dev/null 2>&1; r=$?
  git worktree remove --force "$d/w"; rm -rf "$d"
  [ $r -ne 0 ]
}
for try in 1 2 3 4 5; do
  git fetch -q origin main && git reset -q --hard FETCH_HEAD && git clean -fdq -- src || exit 1
  bad=0 keep=1
  if [ -d src ] && src_edit_kept; then bad=1 keep=0; echo "src/ on main has edits the HTML lacks: left as they are. Make the same edit in $A (or undo it in src/), and push."
  elif [ -d src ] && ! node tools/build.js --split; then bad=1; git checkout -q -- src; git clean -fdq -- src; fi
  if node tests/tools/codemap.js --write; then git add -A -- docs/CODEMAP.md; else bad=1; git checkout -q -- docs/CODEMAP.md; fi
  [ -d src ] && [ $keep -eq 1 ] && git add -A -- src
  if git diff --cached --quiet; then echo "up to date"; exit $bad; fi
  git commit -qm "$(git diff --cached --quiet -- src && echo "Code map" || echo "Code map and src/") after the latest app change"
  if git push -q origin HEAD:main; then exit $bad; fi
  echo "main moved, try $try"; sleep $((RANDOM % 5 + 1))
done
exit 1
