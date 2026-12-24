#!/bin/sh
set -eu
umask 077
cd /opt/rythm
test -f .env
stamp=$(date -u +%Y%m%d-%H%M%S)
mkdir -p /root/rythm-safety
prior=/root/rythm-safety/$stamp
mkdir "$prior"
tar -czf "$prior/files.tar.gz" Dockerfile .dockerignore compose.yaml Caddyfile server.cjs accounts.cjs ritm/dist
docker compose exec -T app node -e "const s=require('node:sqlite');s.backup(new s.DatabaseSync('/data/rythm.sqlite',{readOnly:true}),'/tmp/before-$stamp.sqlite').catch(e=>{console.error(e);process.exitCode=1})"
docker compose cp "app:/tmp/before-$stamp.sqlite" "$prior/database.sqlite"
test -s "$prior/database.sqlite"
echo "Safety copy: $prior"
umask 022
tar -xzf /root/rythm-update.tar.gz -C /opt/rythm
docker compose up -d --build --no-deps app
docker compose ps
docker compose exec -T app node -e "const fs=require('node:fs');let n=0;const t=setInterval(()=>{const files=fs.readdirSync('/backups').filter(x=>x.endsWith('.sqlite'));if(files.length){console.log('Backups:',files);clearInterval(t)}else if(++n>=30){console.error('Backup not confirmed');process.exit(1)}},1000)"
docker compose logs --tail=15 app
