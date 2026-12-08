# E-FACT — Vendez. Facturez. Encaissez.

Application de facturation pour commerçants (FCFA), convertie du prototype Figma Make en **Next.js 16 (App Router) + Tailwind CSS 4 + PostgreSQL**.

> **Mise en production : voir [DEPLOY.md](DEPLOY.md)** (Docker, HTTPS automatique, sauvegardes, administrateur sécurisé).

## Démarrage (développement)

```bash
npm install
docker compose up -d            # PostgreSQL 16 (ou utilisez votre propre base)
cp .env.example .env            # puis adaptez DATABASE_URL, SESSION_SECRET, ADMIN_SESSION_SECRET
                                # (en local sans HTTPS, ajoutez aussi INSECURE_COOKIES=1)
npm run db:migrate              # crée les tables
npm run db:seed                 # (facultatif) données de démonstration
npm run admin:create -- vous@email.com   # crée VOTRE compte administrateur (+ clé 2FA)
npm run dev                     # http://localhost:3000
```

Compte de démonstration : **77 456 89 10** / mot de passe **demo1234**.

Production : **voir DEPLOY.md**. (HTTPS requis : les cookies sont `Secure`.)

## Architecture

| Dossier | Contenu |
|---|---|
| `db/schema.sql` | Schéma PostgreSQL (users, shops, clients, products, invoices, invoice_items, payments) + vue `invoice_overview` qui calcule payé / reste / statut |
| `src/actions/` | Server Actions (validation Zod, transactions SQL, isolation par boutique) |
| `src/lib/` | Accès base (`pg`), session JWT en cookie httpOnly, requêtes, PDF (pdfkit), formats FR |
| `src/app/(app)/` | Tableau de bord, factures, clients, produits, boutique |
| `src/app/f/[token]` | Lien public du PDF, partagé par WhatsApp (jeton secret par facture) |

## Ce qui est conservé du prototype
Même identité visuelle, mêmes écrans et mêmes textes : tableau de bord, liste des factures, création en 3 étapes, détail avec paiements, clients, ma boutique, connexion/inscription, version mobile avec barre de navigation et bouton +.

## Ergonomie ajoutée
- Statuts calculés automatiquement (payée, partielle, non payée, **en retard** selon l'échéance, annulée).
- Création de facture : recherche produit au clavier, ajout rapide des produits les plus vendus, saisie vocale, création de client sans quitter l'assistant, échéances en un clic, brouillon conservé, catalogue alimenté automatiquement, duplication d'une facture.
- Résumé et total visibles à chaque étape ; montants formatés pendant la saisie.
- Paiement : montant pré-rempli au reste à payer, « Tout payer / La moitié », modes en boutons, reçu PDF numéroté.
- Filtres et recherche dans l'URL (lien partageable, bouton Retour), pagination, lignes cliquables.
- Tableau de bord : « À relancer » avec relance WhatsApp en un tap, indicateurs cliquables.
- Page Produits (catalogue), fiche client avec historique, messages d'erreur sous chaque champ, confirmations avant suppression, états vides, accessibilité (focus, dialogues natifs, contrastes).

## Notes
- Les montants sont des entiers FCFA. La numérotation (`FAC-2026-001`) est atomique, sans doublon.
- Une facture émise n'est pas modifiable (seuls échéance et note) : on l'annule puis on la duplique.
- Les paiements Wave / Orange Money sont déclarés manuellement (pas d'API de vérification).
- Limiteur de tentatives de connexion en mémoire (une instance) : à remplacer par Redis si vous scalez.

## Abonnement : 14 jours d'essai, puis 3 000 FCFA / mois
- À l'inscription, la boutique reçoit 14 jours d'essai (`shops.trial_ends_at`). Un bandeau indique les jours restants.
- À l'expiration : les données restent **consultables et exportables**, mais toute création ou modification est refusée **côté serveur** (pas seulement dans l'interface) tant que l'abonnement n'est pas réactivé.
- Paiement : page `/abonnement`. Le commerçant envoie 3 000 FCFA × N mois sur votre numéro Wave / Orange Money (`PAY_WAVE_NUMBER`, `PAY_ORANGE_NUMBER`) puis saisit le n° de transaction. Vous vérifiez dans `/admin/paiements` et confirmez : l'accès est prolongé de 30 jours × N, à la suite de la période en cours (les jours d'essai restants ne sont pas perdus). Une même transaction ne peut pas être déclarée deux fois.
- Pour un paiement 100 % automatique, brancher une passerelle (PayDunya, PayTech, CinetPay…) : il suffira d'appeler la même logique que `confirmPayment` depuis son webhook.

## Espace administrateur (`/admin`)
Totalement séparé des comptes commerçants (tables, cookie et secret distincts).
- Connexion : e-mail + mot de passe (14 car. min.) + **code TOTP à 6 chiffres** obligatoire (Google Authenticator, Authy…). Codes à usage unique.
- Verrouillage 15 min après 5 échecs ; message d'erreur volontairement générique.
- Session de 8 h maximum, 30 min d'inactivité, révocable ; cookie HttpOnly, SameSite=Strict, limité à `/admin`.
- Chaque page **et** chaque action revérifie l'administrateur ; toutes les actions sont inscrites au journal (`/admin/journal`).
- Option : `ADMIN_ALLOWED_IPS` pour n'autoriser que vos adresses IP.
- Fonctions : vue d'ensemble (essais, abonnés, expirés, encaissé du mois), commerces, validation des paiements, prolonger un essai, offrir des mois, suspendre / réactiver, sécurité (mot de passe, sessions).
- En production : HTTPS obligatoire, `SESSION_SECRET` et `ADMIN_SESSION_SECRET` différents et longs, ne jamais exposer la base sur Internet.

## Carnet mensuel (clients en abonnement)

Pour un client qui paie en fin de mois : fiche client → **Carnet mensuel** (ou *Factures → Carnet mensuel*).
Chaque jour, ajoutez ce qui a été pris (date, produit, quantité). Le carnet est une facture « ouverte » : modifiable,
sans numéro, hors ventes et impayés. En fin de mois, **Clôturer et facturer** attribue le numéro, calcule l'échéance et
produit la facture + PDF + lien WhatsApp. Un seul carnet ouvert par client ; les carnets d'un mois passé sont signalés « À clôturer ».

## Personnalisation de l'espace

Chaque commerce choisit sa couleur à l'inscription (modifiable dans *Ma boutique*). Le menu affiche le nom et le logo du
commerce — jamais celui d'E-FACT. La couleur est aussi utilisée sur les factures PDF.

## Images des produits

Chaque produit peut avoir une photo (appareil photo du téléphone ou galerie) ou un dessin (pictogrammes). L'image est réduite à
320 px dans le navigateur, stockée en base et servie par `/produits/<id>/image` (réservé au commerce propriétaire).
Sans image, une pastille colorée avec l'initiale est affichée. Les produits s'ajoutent à une facture ou à un carnet en touchant leur vignette.
