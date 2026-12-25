#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
umask 022
base=/opt/englishteachthink
host=englishteachthink.com
old=$(readlink -f "$base/current")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
installed=$(cat "$old/SOURCE")
case "$installed" in
  5a17736a1e3eebf82ded8d51d9c7f91d035ba51a|795648a1b0729c4da0aba2a90e53d188b53801fa|bfe94731d959f1b6c77338589072b718a0f1dade) ;;
  *) echo "Check installed version $installed"; exit 1 ;;
esac
socket=$(mysql -NBe 'SELECT @@socket')
[[ $socket =~ ^/(var/)?run/mysqld/[a-zA-Z0-9._-]+$ && -S $socket ]]
runuser -u ett-blog -- test -w "$socket"
systemctl is-active --quiet ett-blog
conf=/etc/systemd/system/ett-blog.service.d/editor.conf
[[ -f $conf && -s /etc/ett-editor.hash ]]
cfg=$(readlink -f "/etc/nginx/sites-enabled/$host")
[[ -f $cfg && $cfg = /etc/nginx/*/englishteachthink.com ]]
db=$(sed -n 's/^Environment=.* DB_NAME=\([a-zA-Z0-9_]*\) .*/\1/p' /etc/systemd/system/ett-blog.service)
[[ $db =~ ^(english|ett)[a-zA-Z0-9_]*$ ]]
work=$(mktemp -d /root/ett-socket.XXXXXXXX)
echo "Backup $work"
cp -p "$cfg" "$work/nginx"
mysqldump --single-transaction --no-tablespaces "$db" ett_articles > "$work/articles.sql"
test -s "$work/articles.sql"
cp -p "$conf" "$work/previous"
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/englishtechthink-app-blog.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
tar --no-same-owner -xzf english.tar.gz
[[ $(cat SOURCE) = a1c2e982aec17f9bed033f7c87b58e7b9b469019 ]]
export PATH="$base/node/bin:$PATH"
install -d -o ett-blog -g ett-blog node_modules .npm-cache .next/cache
runuser -u ett-blog -- env PATH="$PATH" npm ci --omit=dev --ignore-scripts --no-audit --no-fund --cache="$dir/.npm-cache" --loglevel=error
chown -hR root:root node_modules
runuser -u ett-blog -- "$base/node/bin/node" -e 'if(!require("sharp").format.webp.output.file)process.exit(1)'
unit=/etc/systemd/system/ett-blog.service
usr=$(sed -n 's/^Environment=.* DB_USER=\([a-zA-Z0-9_]*\) .*/\1/p' "$unit")
[[ $usr =~ ^[a-zA-Z0-9_]+$ ]]
password_file="/root/mysql-credentials/$usr.password"
grep -Fxq "LoadCredential=mysql:$password_file" "$unit"
runuser -u ett-blog -- "$base/node/bin/node" -e '
 const [socketPath,user,database]=process.argv.slice(1)
 const password=require("fs").readFileSync(0,"utf8").trim()
 const mysql=require("mysql2/promise")
 async function check(){
  const connection=await mysql.createConnection({socketPath,user,database,password})
  await connection.execute("SELECT slug FROM ett_articles LIMIT 0")
  await connection.end()
  console.log("MySQL socket login OK")
 }
 check().catch(err=>{console.error("MySQL check failed",err.code);process.exit(1)})
' "$socket" "$usr" "$db" < "$password_file"
media=/srv/media/englishteachthink
[[ ! -L $media ]]
install -d -o ett-blog -g ett-blog -m700 "$media"
runuser -u ett-blog -- test -w "$media"
mysql "$db" <<'SQL'
SET @q=IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='ett_articles' AND column_name='photo'),'SELECT 1','ALTER TABLE ett_articles ADD COLUMN photo JSON NULL');
PREPARE stmt FROM @q;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SQL
mysql "$db" -e 'SELECT photo FROM ett_articles LIMIT 0'
switch() {
 ln -sT "$1" "$base/.swap-$$"
 mv -Tf "$base/.swap-$$" "$base/current"
}
rollback() {
 trap - ERR INT HUP TERM
 set +e
 switch "$old"
 cp -p "$work/previous" "$conf"
 cp -p "$work/nginx" "$cfg"
 nginx -t && systemctl reload nginx
 systemctl daemon-reload
 systemctl restart ett-blog
 echo 'Activation failed. Previous version selected.'
 exit 1
}
install -d -m755 "$(dirname "$conf")"
trap rollback ERR INT HUP TERM
sed -i "s|^ReadWritePaths=/opt/englishteachthink/release[.].*/.next/cache$|ReadWritePaths=$dir/.next/cache|" "$conf"
grep -Fxq "ReadWritePaths=$dir/.next/cache" "$conf"
grep -Fxq "ReadWritePaths=$media" "$conf" || echo "ReadWritePaths=$media" >> "$conf"
echo "Environment=DB_SOCKET=$socket" >> "$conf"
python3 - "$cfg" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
a="location / {\n        proxy_pass http://127.0.0.1:8802;"
if s.count(a+"\n        client_max_body_size 52m;\n        proxy_read_timeout 180s;")==1:sys.exit(0)
if s.count(a)!=1:sys.exit("Check English nginx location")
p.write_text(s.replace(a,a+"\n        client_max_body_size 52m;\n        proxy_read_timeout 180s;"))
PY
nginx -t
switch "$dir"
systemctl daemon-reload
systemctl restart ett-blog
check(){
 curl --noproxy '*' -fsS --max-time 12 --resolve "$host:443:127.0.0.1" "https://$host$1"
}
systemctl reload nginx
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8802/api/health >"$work/local"
test "$(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' --resolve "$host:443:127.0.0.1" -H "Origin: https://$host" -H 'Content-Type: application/octet-stream' --data 'test' "https://$host/api/editor")" = 401
check /api/health >"$work/health"
grep -q '"ok":true' "$work/health"
check /editor >"$work/page"
grep -q 'Редактор блога' "$work/page"
check /blog >/dev/null
test "$(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' --resolve "$host:443:127.0.0.1" -H "Origin: https://$host" -H 'Content-Type: application/json' --data '{"action":"list"}' "https://$host/api/editor")" = 401
python3 - <<'PY'
import subprocess,re,xml.etree.ElementTree as ET
domain='englishteachthink.com'
base='https://'+domain
def get(path,host=domain):
 return subprocess.check_output(['curl','--noproxy','*','--resolve',host+':443:127.0.0.1','-A','Googlebot','-fsS','--max-time','15','-i','https://'+host+path]).decode()
urls=[v.text for v in ET.fromstring(get('/sitemap.xml').split('\r\n\r\n',1)[1]).iterfind('./{*}url/{*}loc')]
assert all(base+p in urls for p in ['/','/blog','/about','/contact'])
assert all(u in [base+p for p in ['/','/blog','/about','/contact']] or u.startswith(base+'/posts/') for u in urls)
assert 'Sitemap: '+base+'/sitemap.xml' in get('/robots.txt')
assert 'noindex' in get('/editor')
for url in urls:
 html=get(url[len(base):])
 tag=re.search(r'<link\b[^>]*rel="canonical"[^>]*>',html,re.I)
 assert tag,url
 href=re.search(r'href="([^"]+)"',tag.group()).group(1)
 assert (href+'/' if href==base else href)==url,url
 assert not re.search(r'(?:name="robots" content="|x-robots-tag:[^\r\n]*)noindex',html,re.I),url
print('Sitemap OK. Published articles:',len(urls)-4)
print('Editor noindex OK')
PY
trap - ERR INT HUP TERM
echo 'ENGLISH MYSQL SOCKET OK'
if curl -fsS --max-time 12 "https://$host/" -o "$work/home" && grep -q 'Научись думать' "$work/home"; then
 echo 'PUBLIC HOME OK'
else
 echo 'Check public homepage / Cloudflare'
fi
if curl -fsS --max-time 12 "https://$host/sitemap.xml" -o "$work/map" && grep -q '<urlset' "$work/map"; then
 echo 'PUBLIC SITEMAP OK'
else
 echo 'Check public sitemap / Cloudflare'
fi
