#!/usr/bin/env bash
# Pulls the current game data, rebuilds data/generated and publishes a new version.
# Does nothing when upstream has not moved. Run by .github/workflows/sync-game-data.yml.
set -euo pipefail
work="${SYNC_DIR:-$(mktemp -d)}"
app="$PWD"
have="$(node -p "require('./data/generated/meta.json').commit")"
head="$(git ls-remote https://github.com/DiabloTools/d4data HEAD | cut -f1)"
if [[ "$head" == "$have" && "${FORCE:-}" != "1" ]]; then
  echo "Game data is current ($head)."
  exit 0
fi
[[ -d "$work/d4data/.git" ]] || git clone --quiet --depth 1 --filter=blob:none --sparse --no-checkout https://github.com/DiabloTools/d4data "$work/d4data"
cd "$work/d4data"
git fetch --quiet --depth 1 origin HEAD
git sparse-checkout set --no-cone '/attributes.json' '/json/enUS_Text/meta/StringList/*' \
  $(for d in GameBalance Item ItemType Affix Aspect SkillKit SetItemBonus ParagonBoard ParagonNode ParagonGlyph ParagonGlyphAffix ParagonThreshold Power; do echo "/json/base/meta/$d/*"; done)
git checkout --quiet --force --detach FETCH_HEAD
subject="$(git log -1 --format=%s)"
build="$(grep -oE '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' <<<"$subject" | head -1 || true)"
date="$(git log -1 --format=%cs)"
[[ -d "$work/d4lf/.git" ]] || GIT_LFS_SKIP_SMUDGE=1 git clone --quiet --depth 1 https://github.com/d4lfteam/d4lf "$work/d4lf"
cd "$app"
npx tsx scripts/ingest-d4data.ts --root "$work/d4data/json" --live "$work/d4lf/assets/lang/enUS/uniques.json" --build "${build:-unknown}" --date "$date" --commit "$head"
npx tsx --env-file-if-exists=.env.local scripts/publish.ts --from-sync
