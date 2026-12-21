#!/bin/bash
# usage: t113-run.sh "<game name>"  -> prints the T113 JSON summary
NAME="$1"; TAG=$(echo "$NAME" | tr -c 'A-Za-z0-9.\n' '-' | sed 's/-*$//')
ID=$(python -c "import base64,sys;print(base64.urlsafe_b64encode(sys.argv[1].encode()).decode().rstrip('='))" "$NAME")
cd /c/Users/miche/dev/mwg-pixel-dungeon
timeout 1500 node tools/browserTest.mjs --url "http://127.0.0.1:4211/player.html?id=$ID&skipTitle=1" --script tools/scratch/t113-play.mjs > "tools/scratch/t113/$TAG.txt" 2>&1
echo "exit $?"; grep "^T113 " "tools/scratch/t113/$TAG.txt" | sed 's/^T113 //' | python -c "
import sys,json
for l in sys.stdin: print(json.dumps(json.loads(l),indent=1,ensure_ascii=False)[:5000])"
grep -v "^T113 " "tools/scratch/t113/$TAG.txt" | tail -3 | cut -c1-300
