// Tests de transport uniquement : aucun paiement et aucun identifiant CinetPay.
import http from 'node:http';
import https from 'node:https';
import { readFileSync, statSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { pathToFileURL } from 'node:url';

export function request(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Protocole refusé');
    const transport = target.protocol === 'https:' ? https : http;
    let timer;
    const req = transport.get(target, { family: 4, headers, rejectUnauthorized: true }, res => {
      let data = '', size = 0;
      res.on('data', chunk => {
        size += chunk.length;
        if (size > 16384) { res.destroy(); reject(new Error('Réponse trop grande')); return; }
        data += chunk.toString('utf8');
      });
      res.once('end', () => resolve({ status: res.statusCode, body: data }));
      res.once('error', () => reject(new Error('Réponse interrompue')));
      res.once('aborted', () => reject(new Error('Réponse interrompue')));
    });
    timer = setTimeout(() => req.destroy(), 12000);
    req.once('close', () => clearTimeout(timer));
    req.once('error', () => reject(new Error('Connexion impossible ou certificat invalide')));
    // Les redirections ne sont jamais suivies, y compris avec le secret.
  });
}

function secretFromFile() {
  const file = '/etc/hptv-gateway.env';
  const stat = statSync(file);
  if (stat.uid !== 0 || (stat.mode & 0o777) !== 0o600) throw new Error('Le fichier secret doit appartenir à root, mode 0600');
  const text = readFileSync(file, 'utf8');
  const match = /^CINETPAY_GATEWAY_SECRET=([a-f0-9]{64})\r?$/m.exec(text);
  if (!match) throw new Error('Secret du relais absent ou invalide');
  return match[1];
}

export async function checkRelay(origin, secret) {
  const unauth = await request(origin + '/health');
  if (unauth.status !== 401) throw new Error('Le relais doit refuser un accès sans secret (HTTP 401)');
  const auth = await request(origin + '/health', { 'X-HPTV-Gateway-Key': secret });
  let body;
  try { body = JSON.parse(auth.body); } catch { throw new Error('Réponse du relais non JSON'); }
  if (auth.status !== 200 || body.mode !== 'sandbox' || body.ready !== true) throw new Error('Le relais ne confirme pas son état Sandbox');
  console.log('OK : accès anonyme refusé ; relais Sandbox prêt. Aucun appel à CinetPay.');
}

async function main() {
  const [mode, value] = process.argv.slice(2);
  if (mode === '--egress') {
    if (value && !isIPv4(value)) throw new Error('IPv4 attendue invalide');
    const addresses = await Promise.all(['https://api4.ipify.org', 'https://checkip.amazonaws.com'].map(async url => {
      const r = await request(url);
      const ip = r.body.trim();
      if (r.status !== 200 || !isIPv4(ip)) throw new Error('Mesure IPv4 impossible');
      return ip;
    }));
    if (addresses[0] !== addresses[1]) throw new Error('Les deux mesures IPv4 divergent : ne pas déclarer cette IP');
    if (value && addresses[0] !== value) throw new Error('IPv4 sortante différente de celle attendue : vérifier le NAT avec l’hébergeur');
    console.log('IPv4 sortante observée par deux services : ' + addresses[0]);
    console.log('À confirmer auprès de l’hébergeur pour les appels à api.cinetpay.net ; refaire après redémarrage.');
    return;
  }
  if (mode === '--local') return checkRelay('http://127.0.0.1:8787', secretFromFile());
  if (mode === '--https') {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.pathname !== '/' || u.search || u.hash || !u.hostname.includes('.') || /^[\d.]+$/.test(u.hostname)) throw new Error('Origine HTTPS avec nom DNS requise, sans chemin');
    return checkRelay(u.origin, secretFromFile());
  }
  if (mode === '--site') {
    const r = await request('https://hight-prefabrik-tv.pages.dev/api/health');
    let data;
    try { data = JSON.parse(r.body); } catch { throw new Error('Diagnostic du site non JSON'); }
    if (r.status !== 200 || data.mode !== 'sandbox' || data.diagnosticVersion !== 'v2.5' || data.gatewayConfigured !== true || data.database !== true || data.sandboxEnabled !== true || data.episodes !== 10) throw new Error('Le site ne confirme pas encore la configuration v2.5 complète');
    console.log('OK : site v2.5, relais configuré, base accessible, 10 épisodes. Authentification CinetPay à tester avec le diagnostic privé.');
    return;
  }
  throw new Error('Usage : node gateway/verify.mjs --egress [IPV4_ATTENDUE] | --local | --https https://relais.votre-domaine.tld | --site');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error('ÉCHEC : ' + error.message); process.exitCode = 1; });
}
