#!/bin/bash
# Usage: check.sh "<pull request numbers>". Runs inside a checkout of main.
set -eo pipefail
T="$GITHUB_WORKSPACE/tools"
has() { node -e 'process.exit(require("./package.json").scripts?.[process.argv[1]]?0:1)' "$1"; }
expo=0; node -e 'const p=require("./package.json");process.exit((p.dependencies||{}).expo?0:1)' && expo=1
if [ $expo = 0 ]; then npm ci --no-audit --no-fund; npx vite build --outDir "$RUNNER_TEMP/base" --emptyOutDir; fi
git config user.name check; git config user.email check@localhost
for n in $1; do git fetch -q origin "pull/$n/head"; git merge -q --no-edit FETCH_HEAD; echo "MERGED $n"; done
npm ci --no-audit --no-fund
if [ $expo = 1 ]; then
  EXPO_NO_TELEMETRY=1 npx expo export --platform android --output-dir "$RUNNER_TEMP/android"
  CI=1 npx expo install --check || echo "NOTE versions differ from what Expo suggests"
else
  for s in lint typecheck test selftest smoketest build; do if has $s; then echo "== $s"; npm run $s; fi; done
  npx vite build --outDir "$RUNNER_TEMP/new" --emptyOutDir
  node "$T/look.mjs" "$RUNNER_TEMP/base" "$RUNNER_TEMP/new"
fi
echo "ALL GOOD"
