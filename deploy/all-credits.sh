#!/bin/bash
set -Eeuo pipefail
trap 'echo "Installer stopped at line $LINENO. See output above." >&2' ERR
[[ $EUID = 0 ]]
umask 022
dir=$(mktemp -d /root/photo-update.XXXXXXXX)
echo "Installer: $dir"
cd "$dir"
mkdir energy
base=https://raw.githubusercontent.com/andrii-chornyi-it
get(){
 curl -fsSL --retry 2 --max-time 60 "$base/$1/$2/deploy/$3" -o "$4"
 echo "$5  $4" | sha256sum -c -
}
get englishtechthink-app-blog 78dc0996fb88781ebf9c07488bd88392af385e25 metadata.sh english.sh 2d8d0a45ee27f15d1c3f83ca18be04c07caeb5e3e5913b1c7e3535ec0a7e3e84
get scenarii-prazdnikov.com a56b1fd628f0023d7598fedd2fe5cb844c0bad39 metadata.sh scenarii.sh a4955e15c0cab6e75a6369efe0f73bb6a5a3f1a03b41ccddad8d96cada35df6b
get comenergycompany.com 533ac5894b23c048307d4ed29a59ac198af9077e photos.sh energy/photos.sh c8bb8faf2813cc20bb4b04980c01796d235a56d693e11505eab99f16ade0211b
get comenergycompany.com 533ac5894b23c048307d4ed29a59ac198af9077e landing.py energy/landing.py 501153a27c686faa32d966d5c8c1000e25632e371a308fdb72bea0c6d7bf34e3
get comenergycompany.com 533ac5894b23c048307d4ed29a59ac198af9077e credits.py energy/credits.py e61cb78762d18cbbe8c62d9a6eb90b1e25232224e8c5c92965e49ec17a345139
get comenergycompany.com 533ac5894b23c048307d4ed29a59ac198af9077e sync-credits.sh energy/sync-credits.sh 205b6c8634a52baa0678f0e57a8a9be20350be92074633f607cc58b8e239a471
get comenergycompany.com 533ac5894b23c048307d4ed29a59ac198af9077e apply.py energy/apply.py 2381df6fd9005578b9ad90dfc408c17dbdaeba40f022b18e1fd971e2df1e5569
for script in english.sh scenarii.sh energy/*.sh; do bash -n "$script"; done
/usr/bin/python3 -c 'from PIL import Image,features,IptcImagePlugin; assert features.check("webp")'
install -d -m700 /etc/stock-photos
python3 - "$@" <<'PY'
from pathlib import Path
from datetime import date
import os,json,sys,re
p=Path('/etc/stock-photos/registry.json')
data=json.loads(p.read_text()) if p.exists() else {}
if len(sys.argv)>1:
    stock,kind,day=sys.argv[1:]
    if not re.fullmatch('[0-9]{1,20}',stock) or kind not in ['Standard','Enhanced']:sys.exit('Invalid record')
    entry={'license':kind,'licensed':date.fromisoformat(day).isoformat()}
    if stock in data and data[stock]!=entry:sys.exit('Review conflicting license record')
    data[stock]=entry
tmp=p.with_suffix('.tmp')
tmp.write_text(json.dumps(data))
tmp.chmod(0o600)
tmp.replace(p)
PY
bash english.sh 19e569b9d6a161d5837e3a1776851c9d6e7ed319
bash scenarii.sh 24b79d3eabbee1c1d8e12da2c898ea7d934fd798
bash energy/photos.sh
echo 'ALL THREE PHOTO MODULES READY'
