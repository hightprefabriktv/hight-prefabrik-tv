# Relais VPS IPv4 fixe — HIGHT PREFABRIK TV, Sandbox v2.5

## État au 23 décembre 2026

Le relais et son raccordement au Worker sont préparés dans la branche
`sandbox-fixed-ip-gateway-v25`. L’installation distante, l’IPv4 réelle,
le certificat HTTPS et les essais CinetPay restent à réaliser tant que le VPS
et son accès administrateur ne sont pas disponibles. Les tests locaux utilisent
des données fictives ; ils ne prouvent pas une autorisation CinetPay.
Le site principal observé le 23 décembre est encore en v2.4.

Flux prévu : navigateur → site Cloudflare Pages → relais HTTPS du VPS →
`api.cinetpay.net`, avec sortie IPv4 imposée pour ce dernier appel.
Les notifications CinetPay reviennent directement sur le site Cloudflare.

Les quatre séries, les vidéos et la base restent chez Cloudflare. Le relais ne
stocke pas de clé CinetPay ; il transmet en mémoire les identifiants que le
Worker fournit depuis ses secrets. Ne journaliser aucun corps, jeton ou en-tête.
Seul le mode Sandbox est accepté. Le passage en production nécessite une
modification et une validation distinctes.

## 1. Préparer le VPS et le DNS

Prérequis : un VPS Debian/Ubuntu maintenu avec systemd, IPv4 publique fixe
confirmée par l’hébergeur et accès SSH par clé testé ; un nom DNS contrôlé ;
les accès administrateur à Cloudflare Pages et au compte CinetPay Sandbox.
Ne pas transmettre de mot de passe ou de clé privée dans le chat.

Si le VPS n’existe pas, sa commande et son abonnement restent à valider par le
propriétaire. Aucun achat n’est effectué par ces scripts.

1. Installer les mises à jour, Node.js LTS 22 ou 24 dans `/usr/bin/node` depuis
   une source officielle et Caddy depuis son dépôt officiel. Installer aussi
   `openssl`, `curl`, `git` et les utilitaires système habituels.
   Sources : [Node.js](https://nodejs.org/en/download) et
   [Caddy Debian/Ubuntu](https://caddyserver.com/docs/install#debian-ubuntu-raspbian).
2. Créer un enregistrement DNS **A** du sous-domaine choisi vers l’IPv4 du VPS,
   en mode **DNS uniquement** pour cette procédure. Ne pas ajouter d’AAAA.
   `relais.votre-domaine.tld` est un exemple à remplacer.
3. Autoriser TCP **80/443** dans les pare-feu de l’hébergeur et du VPS, ainsi
   que les sorties DNS/HTTPS nécessaires. Conserver SSH pour l’administration.
   Ne pas ouvrir **8787** : Node écoute sur `127.0.0.1` uniquement.
   Le script ne modifie ni les pare-feu, ni SSH.

Cloudflare Workers exige un nom DNS pour cet appel : ne pas configurer une URL
contenant simplement l’IP. Voir les
[protections des appels sortants](https://developers.cloudflare.com/workers/runtime-apis/fetch/#outbound-fetch-ip-protections).

## 2. Installer le relais

Depuis le VPS :

```bash
git clone --branch sandbox-fixed-ip-gateway-v25 --single-branch https://github.com/hightprefabriktv/hight-prefabrik-tv.git
cd hight-prefabrik-tv
node --test gateway/gateway.test.mjs
sudo bash gateway/install.sh relais.votre-domaine.tld IPV4_PUBLIQUE_DU_VPS
```

Remplacer les deux valeurs d’exemple. Le script vise un VPS neuf avec le
Caddyfile standard. Il refuse une installation existante ou un Caddy
personnalisé, contrôle DNS et IPv4 sortante, copie le service puis génère un
secret de 64 caractères hexadécimaux dans `/etc/hptv-gateway.env` (root, 0600).
Il active Node, teste sa santé locale, valide le Caddyfile et recharge Caddy.
Le Caddyfile initial est conservé dans `/etc/caddy/Caddyfile.before-hptv`.
Le secret n’est jamais affiché par le script.

Sur un VPS déjà utilisé, installer manuellement `server.mjs` et `verify.mjs`
dans `/opt/hptv-gateway/`, le service dans `/etc/systemd/system/`, et un secret
aléatoire root/0600 dans `/etc/hptv-gateway.env`. Adapter le bloc de
`Caddyfile.example`, l’ajouter une seule fois à la configuration Caddy active,
puis valider avant rechargement. Ne pas activer les journaux d’accès du relais.

Si une étape échoue après la copie du service, préserver son secret et corriger
l’étape en échec manuellement. Ne pas effacer le fichier pour relancer le script.
Aucun redémarrage du VPS n’est automatique.

## 3. Tester le relais et relever l’IP à déclarer

```bash
sudo systemctl is-active hptv-gateway caddy
sudo node /opt/hptv-gateway/verify.mjs --local
sudo node /opt/hptv-gateway/verify.mjs --https https://relais.votre-domaine.tld
node gateway/verify.mjs --egress IPV4_PUBLIQUE_DU_VPS
```

Attendus : services actifs, accès anonyme HTTP 401 et accès autorisé HTTP 200
avec `mode: sandbox` et `ready: true`. La route `/health` vérifie uniquement
le relais ; aucun appel CinetPay. Le test HTTPS vérifie le certificat public
et ne suit aucune redirection. Attendre l’émission du certificat si nécessaire.
Ne jamais désactiver la validation TLS.

La commande `--egress` interroge deux services publics sans secret. Les deux
IPv4 doivent être identiques et correspondre à l’IP attendue. En présence de NAT,
faire confirmer par l’hébergeur l’adresse de sortie utilisée vers CinetPay.
Ces mesures ne prouvent pas à elles seules l’IP observée par CinetPay ni sa
permanence : la réservation de l’IP doit être garantie par l’hébergeur.
Après un redémarrage prévu par l’administrateur, refaire les tests.

Depuis **un autre réseau**, vérifier le refus anonyme sans secret :

```bash
curl --silent --show-error --output /dev/null --write-out '%{http_code}\n' https://relais.votre-domaine.tld/health
```

Attendu : `401`.

## 4. Déclarer l’IPv4 dans CinetPay

Le support technique a confirmé le 23 décembre 2026 le chemin
**Ressources → API et sécurité** dans le dashboard CinetPay du compte concerné.

1. Ouvrir le compte **Sandbox** utilisé par HIGHT PREFABRIK TV.
2. Aller dans **Ressources → API et sécurité**, puis la rubrique des IP autorisées.
   Le libellé exact du bouton d’ajout n’a pas été vérifié en session connectée.
3. Ajouter l’**IPv4 sortante fixe vérifiée du VPS**, sous forme d’une seule IP.
   Si le formulaire exige un CIDR, utiliser cette IPv4 avec `/32`.
4. Enregistrer et terminer la vérification de sécurité demandée par CinetPay.
   Préserver les autres IP utiles.
5. Vérifier que l’entrée apparaît dans l’environnement Sandbox. Ne pas déclarer
   l’IP du téléphone, une IP Cloudflare, le nom du site ou le port 8787.

Si l’ajout est indisponible, préparer une réponse au support dans le fil
« Blocage HTTP 403 – Intégration Sandbox HIGHT PREFABRIK TV », avec l’IPv4,
le mode Sandbox, le domaine du relais et l’heure UTC du test.
Ne joindre aucun secret, jeton ou cookie. Demander confirmation au propriétaire
avant tout envoi de ce message.

## 5. Raccorder Cloudflare Pages

Dans **Workers & Pages → hight-prefabrik-tv → Settings → Variables and Secrets**,
pour l’environnement du site principal :

| Nom | Type | Valeur |
| --- | --- | --- |
| `CINETPAY_GATEWAY_URL` | Texte | `https://relais.votre-domaine.tld`, sans chemin |
| `CINETPAY_GATEWAY_SECRET` | Secret chiffré | Même secret que `/etc/hptv-gateway.env` |

Transférer le secret directement entre le terminal privé du VPS et Cloudflare,
sans passer par le chat, GitHub ou une capture. Conserver des identifiants
CinetPay Sandbox valides dans les secrets Cloudflare ; si une ancienne clé a été
révoquée, utiliser sa remplaçante. Ne réintroduire aucune clé exposée ou abandonnée.
Préserver `AUTH_PEPPER`, les autres secrets, D1 et les paramètres Stream.

Après validation du relais, du certificat, de la liste IP et des deux variables,
intégrer cette branche dans `main` et vérifier le nouveau déploiement Pages.
Les variables prennent effet au prochain déploiement :
[documentation des secrets Pages](https://developers.cloudflare.com/pages/functions/bindings/#secrets).
L’environnement « Production » de Pages désigne le site principal ; le code
reste en mode **CinetPay Sandbox**. Ne pas y ajouter de clé live.

```bash
node gateway/verify.mjs --site
```

Attendu : v2.5, base accessible, 10 épisodes, `gatewayConfigured: true` et
`sandboxEnabled: true`. Ces indicateurs ne valident pas encore l’authentification
CinetPay. Sans relais configuré, le Worker refuse tout nouvel appel de paiement
sans repli direct.

## 6. Tester CinetPay et un achat simulé

1. Se connecter au compte d’essai du site, puis ouvrir
   [le diagnostic privé](https://hight-prefabrik-tv.pages.dev/api/diagnostic-services).
   L’inscription d’essai utilise le code d’accès prévu ; ne pas le publier.
   Ce diagnostic vérifie l’authentification CinetPay et Stream sans paiement.
   Attendus : `cinetpaySandboxAuth.ok: true`, `cloudflareStream.ok: true` et
   `paymentCreated: false`.
2. Commander un épisode à **500 FCFA en Sandbox**, en utilisant uniquement
   le scénario de simulation CinetPay. Aucun débit réel.
3. Vérifier la confirmation serveur, l’accès dans **Ma bibliothèque** et la
   lecture. Une simple redirection vers la page de succès ne suffit pas.
4. Rejouer une notification de test : aucune double attribution. Vérifier qu’un
   utilisateur non acheteur ne peut pas lire l’épisode.
5. Tester refus, annulation et coupure réseau. Vérifier la commande existante
   dans la bibliothèque avant de réessayer ; aucune création n’est relancée
   automatiquement par le relais.
6. Tester ensuite les packs à 2 000 et 4 000 FCFA. Le pack de 20 à 7 000 FCFA
   reste indisponible tant que le catalogue contient 10 épisodes.

Le SDK officiel décrit la vérification de notification, l’idempotence et la
confirmation du statut : [CinetPay JavaScript](https://github.com/cinetpay/cinetpay-js#webhooks-notifications).

## Diagnostic et suspension

| Résultat | Vérification |
| --- | --- |
| Relais : 401 avec secret | Identité des secrets VPS/Cloudflare, puis redéploiement Pages |
| Relais injoignable ou TLS invalide | DNS A, ports 80/443, services Node/Caddy, certificat |
| Relais : 502 | Sorties DNS/HTTPS vers `api.cinetpay.net`, disponibilité du fournisseur |
| Diagnostic CinetPay : 403 | Liste IP Sandbox, IP réelle vers CinetPay, compte et détail du refus |
| `gatewayConfigured: false` | Origine HTTPS sans chemin et secret hexadécimal de 64 caractères |
| Configuration valide mais auth en échec | Tester le diagnostic privé ; un booléen de configuration ne prouve pas la connectivité |

Un 403 seul ne prouve pas un refus IP. Relever l’heure UTC et le code de
diagnostic expurgé pour le support, sans tentatives répétées.

Pour suspendre les nouveaux paiements, désactiver `SANDBOX_ENABLED` dans Pages
et redéployer. Arrêter le relais si nécessaire. Ne pas rétablir les appels
directs et ne pas supprimer les commandes déjà créées ; conserver leurs
références pour rapprochement.

Validation locale : `node --test gateway/gateway.test.mjs` et
`bash -n gateway/install.sh`. Les tests couvrent les routes autorisées, les refus,
le raccordement du Worker, la panne du fournisseur, le refus de transmettre
le secret sur redirection et la santé du relais sans appel fournisseur.
L’installateur doit encore être exécuté et vérifié sur le VPS réel.

