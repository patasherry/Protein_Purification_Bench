#!/usr/bin/env bash
# Run by the code map workflow after a push to main: src/ (once it is on main) and docs/CODEMAP.md follow the HTML.
# BEFORE is the commit main was at before the push (github.event.before), HEAD~1 when it is not given.
set -u
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
# True when src/ has edits the HTML lacks since $1: src/ and the HTML of this checkout, judged against that commit. On main alone this
# cannot be told from a mirror that is late, because both make the committed src/ and HTML differ, so the base is the commit before the push.
pushed_src_edit() {
  local b=$1 d r
  git cat-file -e "$b:src" 2>/dev/null || return 1
  d=$(mktemp -d) && git worktree add -q --detach "$d/w" "$b" || return 1
  rm -rf "$d/w/src" && cp -R src "$d/w/src" && cp protein-purification-bench.html "$d/w/"
  PPB_ROOT="$d/w" node tools/build.js --stale >/dev/null 2>&1; r=$?
  git worktree remove --force "$d/w"; rm -rf "$d"
  [ $r -ne 0 ]
}
base=${BEFORE:-}
case "$base" in ''|0000000000000000000000000000000000000000) base=$(git rev-parse -q --verify HEAD~1 || echo none);; esac
for try in 1 2 3 4 5; do
  git fetch -q origin main && git reset -q --hard FETCH_HEAD && git clean -fdq -- src || exit 1
  bad=0 keep=1
  # src/ edits the HTML lacks are never overwritten: the run goes red and leaves them for a person (node tools/build.js)
  if [ -d src ] && [ "$base" != none ] && pushed_src_edit "$base"; then bad=1 keep=0; echo "src/ has edits the HTML lacks: left as they are. Run node tools/build.js"
  elif [ -d src ] && ! node tools/build.js --split; then bad=1; git checkout -q -- src; git clean -fdq -- src; fi
  if node tests/tools/codemap.js --write; then git add -A -- docs/CODEMAP.md; else bad=1; git checkout -q -- docs/CODEMAP.md; fi
  [ -d src ] && [ $keep -eq 1 ] && git add -A -- src
  if git diff --cached --quiet; then echo "up to date"; exit $bad; fi
  git commit -qm "$(git diff --cached --quiet -- src && echo "Code map" || echo "Code map and src/") after the latest app change"
  if git push -q origin HEAD:main; then exit $bad; fi
  echo "main moved, try $try"; sleep $((RANDOM % 5 + 1))
done
exit 1
