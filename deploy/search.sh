#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
umask 022
base=/opt/englishteachthink
host=englishteachthink.com
old=$(readlink -f "$base/current")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
[[ $(cat "$old/SOURCE") = c6701c38560ae319b2298be3b642cbb8b8c44942 ]] || { echo "Check installed version"; exit 1; }
systemctl is-active --quiet ett-blog
conf=/etc/systemd/system/ett-blog.service.d/editor.conf
[[ -f $conf && -s /etc/ett-editor.hash ]]
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cp -p "$conf" "$work/previous"
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/englishtechthink-app-blog.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
tar --no-same-owner -xzf english.tar.gz
[[ $(cat SOURCE) = 5a17736a1e3eebf82ded8d51d9c7f91d035ba51a ]]
export PATH="$base/node/bin:$PATH"
install -d -o ett-blog -g ett-blog node_modules .npm-cache .next/cache
runuser -u ett-blog -- env PATH="$PATH" npm ci --omit=dev --ignore-scripts --no-audit --no-fund --cache="$dir/.npm-cache" --loglevel=error
chown -hR root:root node_modules
switch() {
 ln -sT "$1" "$base/.swap-$$"
 mv -Tf "$base/.swap-$$" "$base/current"
}
rollback() {
 trap - ERR INT HUP TERM
 set +e
 switch "$old"
 cp -p "$work/previous" "$conf"
 systemctl daemon-reload
 systemctl restart ett-blog
 echo 'Activation failed. Previous version selected.'
 exit 1
}
install -d -m755 "$(dirname "$conf")"
trap rollback ERR INT HUP TERM
sed -i "s|^ReadWritePaths=/opt/englishteachthink/release[.].*/.next/cache$|ReadWritePaths=$dir/.next/cache|" "$conf"
grep -Fxq "ReadWritePaths=$dir/.next/cache" "$conf"
switch "$dir"
systemctl daemon-reload
systemctl restart ett-blog
check(){
 curl --noproxy '*' -fsS --max-time 12 --resolve "$host:443:127.0.0.1" "https://$host$1"
}
sleep 2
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
urls=[v.text for v in ET.fromstring(get('/sitemap.xml').split('\r\n\r\n',1)[1]).iterfind('.//{*}loc')]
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
echo 'ENGLISH INDEXING READY'
echo "https://$host/sitemap.xml"
if curl -fsS --max-time 12 "https://$host/sitemap.xml" -o "$work/map" && grep -q '<urlset' "$work/map"; then
 echo 'PUBLIC SITEMAP OK'
else
 echo 'Check public sitemap / Cloudflare'
fi
