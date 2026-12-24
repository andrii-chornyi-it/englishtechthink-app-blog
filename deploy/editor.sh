#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
umask 022
base=/opt/englishteachthink
host=englishteachthink.com
old=$(readlink -f "$base/current")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
[[ $(cat "$old/SOURCE") = 85e6f0d9df8b8e219aee1453b84c0e13dfcb897f ]] || { echo "Check installed version"; exit 1; }
systemctl is-active --quiet ett-blog
conf=/etc/systemd/system/ett-blog.service.d/editor.conf
[[ ! -e $conf && ! -e /etc/ett-editor.hash ]]
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
echo 'Create a separate password for the English site.'
python3 - >"$work/hash" <<'PY'
import os,sys,hashlib,getpass
if sys.argv[1:]==['--test']:
    pwd=os.environ['TEST_PASS']
else:
    pwd=getpass.getpass('New English editor password (14-100 ASCII characters): ')
    if not (pwd.isascii() and pwd.isprintable() and 14<=len(pwd)<=100 and pwd==getpass.getpass('Repeat password: ')):
        sys.exit('Passwords differ or invalid length. Try again.')
salt=os.urandom(16)
print(salt.hex()+':'+hashlib.scrypt(pwd.encode(),salt=salt,n=32768,r=8,p=3,maxmem=67108864,dklen=32).hex())
PY
grep -Eq '^[0-9a-f]{32}:[0-9a-f]{64}$' "$work/hash"
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/englishtechthink-app-blog.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
tar --no-same-owner -xzf english.tar.gz
[[ $(cat SOURCE) = c6701c38560ae319b2298be3b642cbb8b8c44942 ]]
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
 rm -f "$conf" /etc/ett-editor.hash
 systemctl daemon-reload
 systemctl restart ett-blog
 echo 'Activation failed. Previous version selected.'
 exit 1
}
install -d -m755 "$(dirname "$conf")"
trap rollback ERR INT HUP TERM
install -m600 "$work/hash" /etc/ett-editor.hash
cat >"$conf" <<UNIT
[Service]
LoadCredential=editor:/etc/ett-editor.hash
Environment=EDITOR_FILE=%d/editor
ReadWritePaths=
ReadWritePaths=$dir/.next/cache
UNIT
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
trap - ERR INT HUP TERM
echo 'ENGLISH EDITOR READY'
