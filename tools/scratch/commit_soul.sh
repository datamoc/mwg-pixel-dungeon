set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/soul.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/soul_blobs/list.json'))))"); do
  git update-index --add --cacheinfo 100644,$(git hash-object -w tools/scratch/soul_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Port the SoulMark restoration and the Necromancer wraith, close R036

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/soul.shas
git diff --stat $old $new | tail -10
