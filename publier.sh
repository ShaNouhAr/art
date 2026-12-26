#!/bin/sh
# Compile puis publie dans dist/, servi par nginx. L'ancienne version reste dans dist.avant/.
set -e; cd "$(dirname "$0")"; node tools/build.mjs; mkdir -p dist
rm -rf dist.avant; cp -al dist dist.avant
# D'abord les nouveaux fichiers, la page et le service worker en dernier, puis on retire les restes.
(cd stage && find . -type d -exec mkdir -p ../dist/{} \; && find . -type f ! -name 'index.html*' ! -name 'sw.js*' -exec cp -a --remove-destination {} ../dist/{} \;)
for f in sw.js sw.js.gz index.html index.html.gz; do if [ -f stage/$f ]; then cp -a --remove-destination stage/$f dist/$f; else rm -f dist/$f; fi; done
(cd dist && find . -type f | while read -r f; do [ -f "../stage/$f" ] || rm -f "$f"; done); echo publié
