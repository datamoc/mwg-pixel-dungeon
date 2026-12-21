set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/fade.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/fade_blobs/list.json'))))"); do
  git update-index --add --cacheinfo 100644,$(git hash-object -w tools/scratch/fade_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Add the class-select UI fade and opening fade-in, close R041

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/fade.shas
git diff --stat $old $new | tail -10
