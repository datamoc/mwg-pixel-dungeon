set -e
export GIT_INDEX_FILE=$PWD/tools/scratch/aug.idx
git read-tree HEAD
for f in $(python -c "import json;print(' '.join(json.load(open('tools/scratch/aug_blobs/list.json'))))"); do
  git update-index --add --cacheinfo 100644,$(git hash-object -w tools/scratch/aug_blobs/${f//\//__}),$f
done
old=$(git rev-parse HEAD); tree=$(git write-tree)
new=$(git commit-tree $tree -p $old -m "Port the Armor.Augment EVASION and DEFENSE choices of the Stone of Augmentation (ROADMAP R039, part)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>")
unset GIT_INDEX_FILE
echo $old $new > tools/scratch/aug.shas
git diff --stat $old $new | tail -10
