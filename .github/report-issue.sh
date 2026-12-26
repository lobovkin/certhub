#!/usr/bin/env bash
# report-issue.sh <title> <file>: opens an issue, or comments on the open one with the same title.
set -euo pipefail
gh label create automation --color 0b6b50 --description "Opened by a scheduled job" --force >/dev/null
number=$(gh issue list --state open --label automation --limit 100 --json number,title | TITLE="$1" jq -r '[.[] | select(.title == env.TITLE)][0].number // empty')
if [ -n "$number" ]; then
  gh issue comment "$number" --body-file "$2"
else
  gh issue create --title "$1" --label automation --body-file "$2"
fi
