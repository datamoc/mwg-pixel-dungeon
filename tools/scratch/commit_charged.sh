set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/charged.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/charged_blobs/list.json'))))"); do
  git update-index --add --cacheinfo 100644,$(git hash-object -w tools/scratch/charged_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Port the charged-shot tipped-dart area pass and the ShockingDart lightning (ROADMAP R022, part)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/charged.shas
git diff --stat $old $new | tail -10
