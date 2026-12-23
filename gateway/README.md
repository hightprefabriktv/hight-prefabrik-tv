# Passerelle CinetPay Sandbox — HIGHT PREFABRIK TV (v2.5)

## État
À installer sur un VPS avec IPv4 publique fixe, puis à tester réellement.
Le site et Cloudflare Stream restent chez Cloudflare. Le VPS ne stocke ni films,
ni comptes, ni commandes, ni identifiants CinetPay ; il relaie exclusivement
les requêtes autorisées de paiement Sandbox vers api.cinetpay.net via IPv4.
L'ancienne clé CinetPay reste dans les secrets Cloudflare. Ne jamais la copier
dans GitHub, ni dans un chat. Aucun accès à l'API de production.

## Déploiement à effectuer après acquisition du VPS

1. Choisir un VPS Linux maintenu avec IPv4 publique fixe (OVHcloud VPS-1 est suffisant).
   Vérifier dans le contrat le tarif, l'IPv4, la région et le renouvellement.
   Installer les mises à jour, activer une clé SSH, désactiver l'authentification
   SSH par mot de passe après avoir validé l'accès par clé, et protéger le compte.
2. Disposer d'un nom DNS HTTPS stable que vous contrôlez (un sous-domaine
   existant ou un nom DNS fourni par l'hébergeur réellement utilisable avec un
   certificat public). Créer un enregistrement A vers l'IPv4 du VPS si nécessaire.
   Cloudflare Workers interdit les requêtes directes vers une IP littérale :
   https://developers.cloudflare.com/workers/runtime-apis/fetch/#outbound-fetch-ip-protections.
3. Installer une version LTS maintenue de Node.js (22 ou 24) et Caddy depuis
   leurs sources officielles. Le service Node écoute uniquement sur localhost.
   Vérifier que /usr/bin/node correspond bien à la version installée.
4. Copier server.mjs dans /opt/hptv-gateway/ (propriétaire root),
   hptv-gateway.service dans /etc/systemd/system/. Créer
   /etc/hptv-gateway.env avec permissions 0600, propriété root et la ligne
   CINETPAY_GATEWAY_SECRET=... contenant 64 caractères hexadécimaux aléatoires
   générés avec openssl rand -hex 32. Ne pas afficher ou transmettre ce secret
   en clair. Ajouter la même valeur **chiffrée** dans Cloudflare Pages (secret
   CINETPAY_GATEWAY_SECRET), sans modifier les secrets existants.
5. Adapter Caddyfile.example au nom DNS réel et à la configuration Caddy du VPS.
   Valider sa syntaxe, activer HTTPS public avec renouvellement automatique.
   Ne pas activer de journalisation d'accès des requêtes de cette passerelle.
   N'autoriser que TCP 80/443 pour HTTPS et validation des certificats, et SSH
   limité à l'administrateur. Ne pas ouvrir 8787.
6. Activer le service avec systemctl daemon-reload puis
   systemctl enable --now hptv-gateway. Vérifier son état sans afficher les
   variables d'environnement. Tester l'URL HTTPS : sans secret, HTTP 401 ;
   un appel autorisé à /health répond mode sandbox et ready true, sans paiement.
   Vérifier l'IPv4 sortante effective du VPS auprès de l'hébergeur/du support,
   et enregistrer cette IPv4 dans CinetPay : Ressources > API et sécurité.
7. Dans Cloudflare Pages, renseigner CINETPAY_GATEWAY_URL avec l'origine HTTPS
   exacte (sans chemin) et CINETPAY_GATEWAY_SECRET en secret chiffré.
   Vérifier les deux valeurs avant toute fusion de cette branche dans main.
   Aucun repli vers l'API directe et aucun changement des autres secrets.
   Ne pas utiliser des services de proxy partagés, des certificats non fiables
   ni des tunnels temporaires.

## Tests

Exécuter depuis la racine : node --test gateway/gateway.test.mjs
Les tests locaux utilisent exclusivement de faux secrets et un fournisseur simulé.
Après fusion/déploiement Sandbox contrôlé :
- Vérifier /api/health : v2.5, catalogue de 10 épisodes, gatewayConfigured true.
- Connexion au compte de test puis diagnostic privé /api/diagnostic-services :
  CinetPay et Cloudflare Stream OK, paymentCreated false.
- Création d'une commande d'un épisode à 500 FCFA Sandbox ; vérifier son guichet
  de test, confirmer un paiement simulé selon les instructions CinetPay, jamais
  débiter un compte réel.
- Valider le statut serveur authentique, contrôler absence de doubles commandes,
  rejeu de notification idempotent, accès dans la bibliothèque, lecture signée
  et refus de lecture pour un autre utilisateur non acheteur.
- Tester refus/annulation, autres packs disponibles à 2 000 et 4 000 FCFA.
- Conserver la preuve expurgée de toutes données privées.
- Aucun déploiement commercial ni clé live sans validation explicite.

Le pack de 20 reste prévu à 7 000 FCFA, mais n'est pas activé (catalogue actuel
de 10 épisodes). Aucun changement d'interface ou de tarification.
Si le VPS ou le TLS échoue, aucun nouveau paiement ne doit être initialisé.
Ne pas supprimer les commandes déjà créées ; vérifier leur statut avant réessai.
