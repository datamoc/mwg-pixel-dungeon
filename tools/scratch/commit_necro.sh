set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/necro.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/necro_blobs/list.json'))))"); do
  git update-index --add --cacheinfo 100644,$(git hash-object -w tools/scratch/necro_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Make the Necromancer summon two turns with the rattle telegraph and close R059

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/necro.shas
git diff --stat $old $new | tail -10
