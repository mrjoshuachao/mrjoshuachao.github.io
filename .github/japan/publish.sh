#!/usr/bin/env bash
# Branch-based Pages doesn't rebuild on a GITHUB_TOKEN push. If an earlier
# build failed after committing, retry publication even with a clean worktree.
set -euo pipefail
target='https://mrjoshuachao.github.io/japan/study-log.json'
expected='japan/study-log.json'
check_live() {
  curl --fail --silent --show-error --max-time 12 \
    "$target?check=$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-$1" \
    | cmp -s "$expected" -
}
if ! check_live 0; then
  gh api --method POST "repos/$GITHUB_REPOSITORY/pages/builds" --silent
  # The first run may queue behind the original Pages build.
  for i in {1..45}; do
    sleep 20
    if check_live "$i"; then
      echo 'GitHub Pages 已同步今日學習日誌。'
      exit 0
    fi
  done
  echo '::error::正式站日誌與提交內容不一致。請檢查 Pages 建置紀錄，重新執行可補發佈。'
  exit 1
fi
echo '線上版與目前日誌相同，無需重建。'
