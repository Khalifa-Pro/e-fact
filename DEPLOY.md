# Mise en production d'E-FACT — guide pas à pas

Temps estimé : 45 minutes. Coût typique : un petit serveur (VPS) à 4–7 €/mois + un nom de domaine.

## 0. Ce qu'il vous faut
1. **Un serveur Linux (VPS)** : Ubuntu 24.04, 2 Go de RAM minimum (Hetzner, OVH, Contabo, DigitalOcean…).
2. **Un nom de domaine** (ex. `facture.votredomaine.com`) dont vous pouvez modifier le DNS.
3. Un ordinateur avec un terminal (PowerShell sous Windows, Terminal sous Mac) pour se connecter en SSH.

## 1. Pointer le domaine vers le serveur
Chez votre registraire de domaine, créez un enregistrement **A** : `facture` → l'adresse IP de votre serveur.
Attendez quelques minutes, puis vérifiez : `ping facture.votredomaine.com` doit répondre avec l'IP du serveur.

## 2. Préparer le serveur
```bash
ssh root@IP_DU_SERVEUR

# Mises à jour + Docker
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh

# Pare-feu : seuls SSH, HTTP et HTTPS sont ouverts (la base de données n'est JAMAIS exposée)
apt install -y ufw
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
ufw --force enable
```

## 3. Envoyer le projet
Depuis votre ordinateur (dossier qui contient `e-fact.zip`) :
```bash
scp e-fact.zip root@IP_DU_SERVEUR:/root/
ssh root@IP_DU_SERVEUR
apt install -y unzip && unzip e-fact.zip && cd e-fact
```

## 4. Configurer (l'étape la plus importante)
```bash
cp .env.production.example .env.production
chmod 600 .env.production
nano .env.production
```
Remplissez **toutes** les lignes. Pour générer les secrets, tapez ces commandes et collez chaque résultat :
```bash
openssl rand -hex 24        # → POSTGRES_PASSWORD
openssl rand -base64 48     # → SESSION_SECRET
openssl rand -base64 48     # → ADMIN_SESSION_SECRET   (une AUTRE valeur !)
```
- `DOMAIN` et `APP_URL` : votre domaine (`APP_URL` commence par `https://`).
- `PAY_WAVE_NUMBER` / `PAY_ORANGE_NUMBER` : les numéros qui reçoivent les abonnements.
- `SUPPORT_WHATSAPP` : votre numéro d'assistance (ex. `221770000000`).
- `ADMIN_ALLOWED_IPS` : **recommandé** si votre connexion Internet a une adresse fixe (voir www.mon-ip.com). Laissez vide si votre IP change.

> L'application **refuse de démarrer** si un secret est trop court, identique à l'autre ou resté à la valeur d'exemple. C'est voulu.

## 5. Lancer
```bash
./efact.sh up
./efact.sh status        # 4 lignes : db, app, caddy, backup — "running"/"healthy"
```
Le certificat HTTPS est obtenu automatiquement (compter 1 minute). Ouvrez `https://facture.votredomaine.com` : la page de connexion s'affiche avec le cadenas.

Si ça ne marche pas : `./efact.sh logs app` (application) ou `./efact.sh logs caddy` (HTTPS : presque toujours un DNS pas encore propagé).

## 6. Créer VOTRE compte administrateur
```bash
./efact.sh admin votre@email.com
```
1. Tapez un mot de passe **long et unique** (14 caractères min., majuscule, minuscule, chiffre). Rien ne s'affiche pendant la frappe, c'est normal. Confirmez-le.
2. Le terminal affiche une **clé** (ex. `ABCD EFGH …`). Sur votre téléphone : Google Authenticator / Authy → **+** → « Saisir une clé de configuration » → collez-la (espaces ou non, peu importe), type **basé sur le temps**.
3. **Écrivez la clé sur papier et rangez-la** (ou dans un gestionnaire de mots de passe). Ne la copiez dans aucun message ni e-mail.
4. Ouvrez `https://facture.votredomaine.com/admin/connexion` : e-mail + mot de passe + code à 6 chiffres.

Un seul compte admin suffit. Pour en ajouter un deuxième (associé, secours) : relancez la même commande avec un autre e-mail.

**Problème de connexion ?** `./efact.sh check votre@email.com` : dit si le mot de passe est bon, si le compte est bloqué, et affiche le code attendu pour le comparer à celui du téléphone. `./efact.sh check votre@email.com --unlock` débloque le compte.

## 7. Votre routine d'administrateur
| Quand | Où | Action |
|---|---|---|
| Un commerçant s'abonne | `/admin/paiements` (pastille orange) | Vérifiez la transaction dans **votre application Wave / Orange Money** (montant + n° de transaction), puis **Confirmer**. Introuvable ? **Refuser** + motif. |
| Un commerçant demande un geste | `/admin/commerces/…` | Prolonger l'essai, offrir des mois |
| Abus, impayé grave | `/admin/commerces/…` | Suspendre / Réactiver |
| Une fois par semaine | `/admin` | Regardez les « expirés » : ce sont des clients à relancer |
| Après une alerte | `/admin/journal` | Qui a fait quoi, tentatives de connexion échouées |

## 8. Sauvegardes (déjà automatiques)
- Une sauvegarde de la base est faite **chaque jour** dans le dossier `backups/` (14 jours, 4 semaines, 6 mois conservés).
- Sauvegarde immédiate : `./efact.sh backup`
- **Copiez régulièrement `backups/` hors du serveur** (votre ordinateur, ou un stockage cloud) : une sauvegarde sur le même serveur ne protège pas d'une panne du serveur.
  Exemple depuis votre ordinateur : `scp -r root@IP_DU_SERVEUR:/root/e-fact/backups ./sauvegardes-efact`
- Restaurer : `./efact.sh restore backups/fichier.sql.gz` (remplace toutes les données ; demande de taper OUI).
- **Faites un essai de restauration une fois**, sur un serveur de test, avant d'en avoir besoin.

## 9. Mettre à jour l'application
Envoyez le nouveau zip, remplacez les fichiers **sans toucher à `.env.production` ni `backups/`**, puis :
```bash
./efact.sh up
```
Les migrations de la base s'appliquent automatiquement et sans perte.

## 10. Surveillance
Créez un compte gratuit sur UptimeRobot (ou équivalent) et surveillez `https://facture.votredomaine.com/api/health` : vous recevez un message si le site tombe.

## 11. Perte du téléphone / de la clé 2FA
Sur le serveur :
```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec db \
  psql -U efact -d efact -c "DELETE FROM admins WHERE email='votre@email.com';"
./efact.sh admin votre@email.com
```
Seule une personne qui a accès au serveur peut le faire : c'est ce qui rend l'espace admin sûr.

## 12. Liste de contrôle avant d'ouvrir à vos clients
- [ ] `https://…` affiche le cadenas, et `http://…` redirige vers `https://`
- [ ] Connexion admin réussie avec le code 2FA ; essai avec un mauvais code refusé
- [ ] Inscription d'un commerçant test : l'essai de 14 jours s'affiche
- [ ] Déclaration d'un paiement test → apparaît dans `/admin/paiements` → Confirmer → l'abonnement passe en « actif »
- [ ] `PAY_WAVE_NUMBER` / `PAY_ORANGE_NUMBER` sont vos vrais numéros
- [ ] `SUPPORT_WHATSAPP` renseigné (sinon le bouton « Besoin d'aide ? » reste masqué)
- [ ] `backups/` contient un fichier après 24 h, et vous en avez copié un hors du serveur
- [ ] Supervision `/api/health` active
- [ ] Mentions légales / conditions d'utilisation et politique de confidentialité publiées (obligatoires : vous stockez des données personnelles de clients — voir la loi sénégalaise n° 2008-12 et la CDP)

## Sécurité : ce qui est en place
- HTTPS automatique, HSTS, en-têtes de sécurité (CSP, anti-clickjacking), cookies `Secure` / `HttpOnly`.
- Base de données sur un réseau interne, sans aucun port ouvert vers Internet.
- Espace admin : mot de passe + code TOTP à usage unique, verrouillage après 5 échecs, session 8 h / 30 min d'inactivité, journal d'audit, restriction par IP optionnelle (adresse constatée par Caddy, non falsifiable).
- Démarrage refusé si les secrets sont faibles ; `--reset` de la base et données de démonstration interdits en production.
- Mots de passe stockés chiffrés (bcrypt) ; chaque commerçant ne voit que ses propres données.

## Limites à connaître
- Les paiements d'abonnement sont **validés manuellement** par vous (pas de passerelle automatique). Pour automatiser plus tard : PayDunya, PayTech ou CinetPay, en appelant la même logique que « Confirmer ».
- Le limiteur de tentatives de connexion des **commerçants** est en mémoire : valable pour un serveur (c'est le cas ici).
- Un seul serveur : pas de haute disponibilité. Pour votre taille de départ, c'est un bon compromis.
- Les fichiers Docker n'ont pas pu être construits dans l'environnement où le projet a été préparé (pas de démon Docker) : la configuration a été validée (`docker compose config`) et l'application testée en mode production, mais **faites le premier lancement sur un serveur de test** si vous le pouvez.
