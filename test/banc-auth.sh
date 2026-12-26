#!/bin/sh
# Copie isolée du site (art-test:80, relayé sur localhost:4190) avec un faux Google : banc-auth.sh monte|demonte
# HOTE : chemin du projet vu par Docker, s'il diffère. RESEAU : réseau Docker partagé avec le navigateur de test.
H=${HOTE:-$(cd "$(dirname "$0")/.." && pwd)}; R=${RESEAU:-proxy}; C=${CONF:-nginx.conf}
docker rm -f art-test art-auth-test >/dev/null 2>&1; docker network rm art-test >/dev/null 2>&1
[ "$1" = monte ] || exit 0
docker network create art-test >/dev/null
docker run -d --name art-auth-test --network art-test --network-alias art-auth --add-host google:$(hostname -I | cut -d" " -f1) --user 0 --tmpfs /donnees -m 32m -e GOMEMLIMIT=20MiB \
 -e BASE=http://localhost:4190 -e ADMIN=chef@test.fr -e DEPART=invite@test.fr -e GOOGLE_CLIENT_ID=cid -e GOOGLE_CLIENT_SECRET=sec -e URL_AUTH=http://localhost:4191/auth -e URL_JETON=http://google:4191/token art-auth:latest >/dev/null
docker run -d --name art-test --network art-test -v $H/stage:/usr/share/nginx/html:ro -v $H/$C:/etc/nginx/conf.d/default.conf:ro nginx:alpine >/dev/null
docker network connect $R art-test; docker network connect $R art-auth-test; sleep 1; docker logs art-auth-test 2>&1 | tail -2; docker logs art-test 2>&1 | grep -i emerg
