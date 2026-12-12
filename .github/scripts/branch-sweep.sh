#!/usr/bin/env bash
# Branch sweep: deletes branches nobody needs any more. The rule is in .github/workflows/branch-sweep.yml.
# Run by hand from a clone:  GITHUB_REPOSITORY=owner/repo DRY_RUN=true bash .github/scripts/branch-sweep.sh
set -euo pipefail

repo="${GITHUB_REPOSITORY:?set GITHUB_REPOSITORY to owner/repo}"
dry="${DRY_RUN:-true}"
closed_days="${CLOSED_DAYS:-7}"   # a branch whose last pull request closed longer ago than this goes
orphan_days="${ORPHAN_DAYS:-14}"  # a branch that never had a pull request goes once its last commit is this old
work="$(mktemp -d)"
now="$(date -u +%s)"
summary="${GITHUB_STEP_SUMMARY:-/dev/stdout}"

default="$(gh api "repos/$repo" --jq .default_branch)"
gh api --paginate "repos/$repo/branches?per_page=100" --jq '.[].name' | sort -u > "$work/branches"
gh api --paginate "repos/$repo/pulls?state=all&per_page=100" \
  --jq ".[] | select(.head.repo.full_name == \"$repo\") | [.head.ref, .state, (.closed_at // \"\")] | @tsv" > "$work/prs"

# A failed or empty pull request list would make every branch look like it never had one. Stop rather than guess.
if [ "$(wc -l < "$work/branches")" -gt 1 ] && [ ! -s "$work/prs" ]; then
  echo "No pull requests listed, so nothing is deleted."; exit 1
fi

# For each branch: "open" if any of its pull requests is open, else the newest closed_at, else "none".
awk -F'\t' 'NR == FNR { b[$1] = 1; next }
  ($1 in b) { if ($2 == "open") op[$1] = 1; else if ($3 > last[$1]) last[$1] = $3 }
  END { for (k in b) print k "\t" ((k in op) ? "open" : ((k in last) ? last[k] : "none")) }' \
  "$work/branches" "$work/prs" | sort > "$work/state"

: > "$work/delete"
kept_open=0; kept_recent=0
while IFS=$'\t' read -r name state; do
  [ "$name" = "$default" ] && continue
  case "$state" in
    open) kept_open=$((kept_open + 1)); continue ;;
    none)
      # Look up the date of the branch's last commit by its SHA, which avoids quoting branch names in a URL.
      sha="$(gh api "repos/$repo/git/ref/heads/$name" --jq .object.sha 2>/dev/null || true)"
      [ -z "$sha" ] && continue
      when="$(gh api "repos/$repo/commits/$sha" --jq .commit.committer.date)"
      limit="$orphan_days"; why="no pull request, last commit $when" ;;
    *) when="$state"; limit="$closed_days"; why="pull request closed $when" ;;
  esac
  age=$(( (now - $(date -u -d "$when" +%s)) / 86400 ))
  if [ "$age" -ge "$limit" ]; then printf '%s\t%s\n' "$name" "$why" >> "$work/delete"
  else kept_recent=$((kept_recent + 1)); fi
done < "$work/state"

total="$(wc -l < "$work/branches")"; n="$(wc -l < "$work/delete")"
{
  echo "### Branch sweep"
  echo
  echo "$total branches. Kept: $default, $kept_open with an open pull request, $kept_recent too recent. To delete: $n."
  [ "$dry" = "true" ] && echo && echo "Dry run: nothing was deleted."
  if [ "$n" -gt 0 ]; then echo; echo '```'; cat "$work/delete"; echo '```'; fi
} >> "$summary"

[ "$dry" = "true" ] && exit 0
[ "$n" -eq 0 ] && exit 0

# git push takes many refs at once and is not limited by the API's hourly quota, unlike one DELETE call per branch.
# A batch that fails (say, one branch was already gone) is logged and the sweep goes on: git deletes the other refs anyway.
cut -f1 "$work/delete" | xargs -n 50 sh -c 'git push --quiet origin --delete "$@" || echo "A batch reported an error: $*"' _
left="$(gh api --paginate "repos/$repo/branches?per_page=100" --jq '.[].name' | wc -l)"
echo "Done. $left branches remain." >> "$summary"
