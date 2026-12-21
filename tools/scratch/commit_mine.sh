set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/mine.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/mine_blobs/list.json'))))"); do
  git update-index --cacheinfo 100644,$(git hash-object -w tools/scratch/mine_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Persist the Blacksmith mine as a stored floor and close R055 and R056

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/mine.shas
git diff --stat $old $new | tail -10
