#!/usr/bin/env bash
# À lancer sur un VPS Debian/Ubuntu neuf, après installation de Node et Caddy.
# Ne touche ni au pare-feu, ni à SSH, ni à Cloudflare, ni au compte CinetPay.
set -euo pipefail
umask 077

fail() { printf '%s\n' "$*" >&2; exit 1; }
[[ ${EUID} -eq 0 ]] || fail 'Lancer avec sudo.'
[[ $# -eq 2 ]] || fail 'Usage : sudo bash gateway/install.sh relais.votre-domaine.tld IPV4_PUBLIQUE'
relay_domain=$1
relay_ipv4=$2
[[ $relay_domain =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || fail 'Nom DNS invalide.'
[[ ${#relay_domain} -le 253 ]] || fail 'Nom DNS trop long.'
[[ -x /usr/bin/node ]] || fail 'Installer Node.js LTS 22 ou 24 dans /usr/bin/node.'
[[ -x /usr/bin/caddy ]] || fail 'Installer Caddy depuis son dépôt officiel.'
for relay_tool in systemctl openssl getent install flock awk sort; do
  command -v "$relay_tool" >/dev/null || fail "Commande manquante : $relay_tool"
done
/usr/bin/node -e 'if (![22,24].includes(Number(process.versions.node.split(".")[0]))) process.exit(1)' || fail 'Node.js LTS 22 ou 24 requis.'
/usr/bin/node --input-type=module -e 'import { isIPv4 } from "node:net"; if (!isIPv4(process.argv[1])) process.exit(1)' "$relay_ipv4" || fail 'IPv4 invalide.'
[[ -d /run/systemd/system ]] || fail 'systemd doit être actif.'
exec 9>/run/hptv-gateway-install.lock
flock -n 9 || fail 'Une installation est déjà en cours.'

relay_source=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
for relay_file in server.mjs verify.mjs hptv-gateway.service; do
  [[ -f "$relay_source/$relay_file" ]] || fail "Fichier absent : $relay_file"
done
[[ ! -e /etc/hptv-gateway.env && ! -L /etc/hptv-gateway.env ]] || fail 'Installation existante : arrêt pour préserver son secret. Ne pas le régénérer.'
[[ ! -e /etc/systemd/system/hptv-gateway.service ]] || fail 'Service existant : mise à jour à traiter séparément.'
[[ ! -e /opt/hptv-gateway ]] || fail 'Répertoire existant : arrêt sans remplacement.'
[[ -f /etc/caddy/Caddyfile && ! -L /etc/caddy/Caddyfile ]] || fail 'Caddyfile standard absent ou lien symbolique : configuration manuelle nécessaire.'
[[ ! -e /etc/caddy/hptv-gateway.Caddyfile ]] || fail 'Configuration du relais déjà présente.'
# Éviter une importation en double et les configurations existantes complexes.
if /usr/bin/caddy adapt --config /etc/caddy/Caddyfile --adapter caddyfile 2>/dev/null | /usr/bin/node --input-type=module -e '
  let text=""; for await (const c of process.stdin) text+=c;
  const c=JSON.parse(text), servers=Object.values(c.apps?.http?.servers||{});
  process.exit(servers.length===1 && servers[0].listen?.length===1 && servers[0].listen[0]===":80" && servers[0].routes?.length===1 && servers[0].routes[0].handle?.[0]?.handler==="vars" ? 0 : 1);
'; then
  :
else
  fail 'Caddy est déjà personnalisé. Ajouter manuellement le bloc Caddyfile.example après validation ; aucun fichier modifié.'
fi

relay_addresses=$(getent ahostsv4 "$relay_domain") || fail 'Le DNS A du relais ne résout pas.'
[[ $(printf '%s\n' "$relay_addresses" | awk '{print $1}' | sort -u) == "$relay_ipv4" ]] || fail 'Le DNS A doit pointer uniquement vers l’IPv4 fournie.'
/usr/bin/node "$relay_source/verify.mjs" --egress "$relay_ipv4"

relay_temp=$(mktemp -d /etc/caddy/.hptv-install.XXXXXX)
trap 'rm -rf -- "$relay_temp"' EXIT
cat >"$relay_temp/relay.Caddyfile" <<EOF
$relay_domain {
    reverse_proxy 127.0.0.1:8787
    header Cache-Control "no-store"
}
EOF
# Conserver le Caddyfile d’origine et valider le candidat avant activation.
cat /etc/caddy/Caddyfile >"$relay_temp/Caddyfile"
printf '\nimport %s\n' "$relay_temp/relay.Caddyfile" >>"$relay_temp/Caddyfile"
/usr/bin/caddy validate --config "$relay_temp/Caddyfile" --adapter caddyfile

install -d -o root -g root -m 0755 /opt/hptv-gateway
install -o root -g root -m 0644 "$relay_source/server.mjs" "$relay_source/verify.mjs" /opt/hptv-gateway/
install -o root -g root -m 0644 "$relay_source/hptv-gateway.service" /etc/systemd/system/hptv-gateway.service
{ printf 'CINETPAY_GATEWAY_SECRET='; openssl rand -hex 32; } >"$relay_temp/gateway.env"
install -o root -g root -m 0600 "$relay_temp/gateway.env" /etc/hptv-gateway.env
systemctl daemon-reload
systemctl enable --now hptv-gateway
# systemd Type=simple démarre avant l’ouverture du port : attendre au plus 5 s.
relay_ready=false
for relay_attempt in 1 2 3 4 5; do
  if /usr/bin/node /opt/hptv-gateway/verify.mjs --local; then relay_ready=true; break; fi
  sleep 1
done
[[ $relay_ready == true ]] || fail 'Le service local ne répond pas. La configuration HTTPS reste inchangée.'
install -o root -g root -m 0644 /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-hptv
install -o root -g root -m 0644 "$relay_temp/relay.Caddyfile" /etc/caddy/hptv-gateway.Caddyfile
cat /etc/caddy/Caddyfile.before-hptv >"$relay_temp/final.Caddyfile"
printf '\nimport /etc/caddy/hptv-gateway.Caddyfile\n' >>"$relay_temp/final.Caddyfile"
/usr/bin/caddy validate --config "$relay_temp/final.Caddyfile" --adapter caddyfile
install -o root -g root -m 0644 "$relay_temp/final.Caddyfile" /etc/caddy/Caddyfile
if ! systemctl reload caddy; then
  install -o root -g root -m 0644 /etc/caddy/Caddyfile.before-hptv /etc/caddy/Caddyfile
  systemctl reload caddy || true
  fail 'Rechargement Caddy échoué. Caddyfile d’origine restauré ; relais local installé.'
fi
printf 'Relais local installé. Origine HTTPS : https://%s\n' "$relay_domain"
printf 'Le secret n’a pas été affiché. Suivre gateway/README.md pour Cloudflare et CinetPay.\n'
