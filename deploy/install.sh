#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
umask 022
host=englishteachthink.com
base=/opt/englishteachthink
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ ]]
if [[ -e $base/current || -e /etc/systemd/system/ett-blog.service || -n $(ss -H -ltn 'sport = :8802') ]]; then
 echo "Port 8802 or installation already exists. Stopped."; exit 1
fi
db=$(mysql -N -e "SHOW DATABASES" | grep -Ei '^(english[a-z0-9_]*|ett(_[a-z0-9_]+)?)$' || true)
if [[ ! $db =~ ^[a-zA-Z0-9_]+$ ]]; then echo "Check English database name"; exit 1; fi
shopt -s nullglob
files=(/root/mysql-credentials/english*.password /root/mysql-credentials/ett*.password)
if ((${#files[@]}!=1)); then echo 'Check English credential filename'; exit 1; fi
pw=${files[0]}
usr=$(basename "$pw" .password)
[[ $usr =~ ^[a-zA-Z0-9_]+$ && -s $pw ]]
printf 'Database %s, user %s\n' "$db" "$usr"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
printf '[client]\nuser=%s\npassword=%s\n' "$usr" "$(cat "$pw")" > "$tmp/mysql.cnf"
chmod 600 "$tmp/mysql.cnf"
appdb=(mysql --defaults-extra-file="$tmp/mysql.cnf" -h127.0.0.1 -N "$db")
"${appdb[@]}" -e 'SELECT DATABASE()'
install -d -m755 "$base"
node=$(readlink -f /opt/scenarii/node)
[[ -x $node/bin/node ]]
if [[ ! -x $base/node/bin/node ]]; then cp -aT "$node" "$base/node"; fi
export PATH="$base/node/bin:$PATH"
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/englishtechthink-app-blog.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
tar --no-same-owner -xzf english.tar.gz
[[ $(cat SOURCE) = 85e6f0d9df8b8e219aee1453b84c0e13dfcb897f ]]
test -s .next/BUILD_ID
test -s public/london-panorama.jpg
if ! id ett-blog >/dev/null 2>&1; then
 useradd --system --user-group --home-dir /nonexistent --shell /usr/sbin/nologin ett-blog
fi
[[ $(id -u ett-blog) != 0 && $(id -gn ett-blog) = ett-blog ]]
install -d -o ett-blog -g ett-blog node_modules .npm-cache .next/cache
runuser -u ett-blog -- env PATH="$PATH" npm ci --omit=dev --ignore-scripts --no-audit --no-fund --cache="$dir/.npm-cache" --loglevel=error
chown -hR root:root node_modules
mysql "$db" <<'SQL'
CREATE TABLE IF NOT EXISTS ett_articles (
 slug VARCHAR(180) PRIMARY KEY,
 title VARCHAR(255) NOT NULL,
 summary TEXT NOT NULL,
 body MEDIUMTEXT NOT NULL,
 published_at DATETIME DEFAULT NULL,
 INDEX by_publication (published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
SQL
"${appdb[@]}" -e 'SELECT COUNT(*) AS articles FROM ett_articles'
ln -sT "$dir" "$base/current"
cat >/etc/systemd/system/ett-blog.service <<UNIT
[Unit]
Description=English Teach Think
After=network.target mysql.service
Wants=mysql.service

[Service]
User=ett-blog
Group=ett-blog
WorkingDirectory=$base/current
ExecStart=$base/node/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 8802
Environment=NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 DB_NAME=$db DB_USER=$usr DB_FILE=%d/mysql
LoadCredential=mysql:$pw
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=$dir/.next/cache
UMask=0027

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now ett-blog
curl -fsS --retry 12 --retry-connrefused --retry-delay 1 http://127.0.0.1:8802/api/health
echo
curl -fsS http://127.0.0.1:8802/ > "$tmp/home"
grep -q 'Научись думать' "$tmp/home"
echo "ENGLISH LOCAL OK"
python3 - <<'PYTHON'
import os, re, signal, shutil, tempfile, time, sys, subprocess
from pathlib import Path
host='englishteachthink.com'
cfg=(Path('/etc/nginx/sites-enabled')/host).resolve(strict=True)
old=cfg.read_text()
pattern=r'location\s+/\s*\{\s*try_files\s+\$uri\s+\$uri/\s+=404;\s*\}'
if cfg.name!=host or old.count('root /var/www/'+host+';')!=1 or len(re.findall(pattern,old))!=1 or 'proxy_pass' in old:
    sys.exit('Check English nginx configuration. No nginx changes.')
new=re.sub(pattern,'''location / {
        proxy_pass http://127.0.0.1:8802;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header Connection "";
    }''',old)
backup=Path(tempfile.mkdtemp(prefix='english-nginx-',dir='/root'))/host
shutil.copy2(cfg,backup)
print('Backup',backup,flush=True)
def reload():
    subprocess.run(['nginx','-t'],check=True)
    subprocess.run(['systemctl','reload','nginx'],check=True)
for sig in (signal.SIGHUP,signal.SIGTERM):
    signal.signal(sig,lambda *_:sys.exit(1))
with tempfile.TemporaryDirectory(dir=cfg.parent) as tmp:
    staged=Path(tmp)/'new'
    staged.write_text(new)
    shutil.copymode(cfg,staged)
    if cfg.read_text()!=old: sys.exit('Configuration changed')
    try:
        staged.replace(cfg)
        reload()
        time.sleep(2)
        for name in [host,'www.'+host]:
            def get(path):
                return subprocess.check_output(['curl','-fsS','--max-time','12','--noproxy','*','--resolve',name+':443:127.0.0.1','https://'+name+path])
            html=get('/').decode()
            if 'Научись думать' not in html or 'noindex' not in html: raise RuntimeError('Check homepage')
            if 'швейная машинка' not in get('/about').decode(): raise RuntimeError('Check about')
            get('/contact')
            get('/blog')
            get('/api/health')
            get('/london-panorama.jpg')
            asset=re.search(r'href="(/_next/static/[^"]+\.css[^"]*)"',html)
            if not asset or not get(asset[1]): raise RuntimeError('Check CSS')
            print(name,'HTTPS + Next.js + MySQL OK')
    except BaseException:
        shutil.copy2(backup,staged)
        staged.replace(cfg)
        reload()
        print('Previous nginx configuration restored')
        raise
PYTHON
echo 'ENGLISH TEACH THINK LIVE'
