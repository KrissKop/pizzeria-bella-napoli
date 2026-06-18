# Design : Backend + Dashboard pour Pizzeria Bella Napoli

Date : 2026-06-18

## Contexte

Le site est aujourd'hui 100% statique (HTML/CSS/JS). Le panier, la "commande" et le
formulaire de contact sont entièrement simulés côté navigateur via `localStorage` :
rien n'est réellement enregistré, aucun paiement n'est réellement traité, et le
formulaire de contact se contente d'un `alert()`.

L'objectif est d'ajouter un vrai backend permettant :
- d'enregistrer réellement les commandes
- de traiter un vrai paiement par carte (Stripe)
- de gérer le menu, les commandes, les messages de contact et les comptes employés
  depuis un dashboard protégé par connexion

## 1. Stack technique

- **Backend** : Node.js + Express (API REST)
- **Base de données** : PostgreSQL
- **ORM** : Prisma (migrations + accès aux données, évite le SQL à la main et les
  injections SQL)
- **Authentification** : mots de passe hashés (bcrypt) + session via JWT stocké dans
  un cookie `httpOnly` + `secure`
- **Paiement** : Stripe (clés API existantes du propriétaire, mode test en
  développement)
- **Frontend public** : pages HTML/CSS/JS existantes, connectées à l'API au lieu du
  `localStorage` pur (le panier reste en `localStorage` jusqu'au passage de commande)
- **Dashboard admin** : nouvelles pages HTML/CSS/JS dans un dossier séparé (`/admin`),
  protégées par connexion

Un seul serveur Express sert le site public, le dashboard et l'API — un seul
processus à lancer, et un déploiement simple plus tard peu importe l'hébergeur
choisi (le projet n'est volontairement pas lié à un hébergeur précis à ce stade).

## 2. Modèle de données (PostgreSQL via Prisma)

- **User** : id, email, mot de passe (hashé), nom, rôle (`owner` ou `employee`)
- **MenuItem** : id, nom, description, catégorie, prix, image, disponible
  (booléen) — alimente la page menu dynamiquement
- **Order** : id, nom client, adresse, téléphone, mode de paiement, statut
  (`en_attente` / `en_preparation` / `livree` / `annulee`), total, date de création
- **OrderItem** : id, commande liée, nom du produit (copié au moment de la
  commande), quantité, prix unitaire (copié au moment de la commande, indépendant
  d'un changement de prix ultérieur du menu)
- **ContactMessage** : id, nom, email, message, date, lu (booléen)

## 3. API

### Routes publiques (sans connexion)
- `GET /api/menu` — menu pour affichage dynamique de la page menu
- `POST /api/contact` — enregistre un message de contact
- `POST /api/orders` — crée une commande à partir du panier
- `POST /api/payments/create-intent` — crée une intention de paiement Stripe,
  renvoie le `client secret` au formulaire de paiement
- `POST /api/payments/webhook` — appelé par Stripe pour confirmer la réception du
  paiement et passer la commande au statut payé

### Routes dashboard (connexion requise)
- `POST /api/auth/login`, `POST /api/auth/logout`
- `GET /api/orders`, `PATCH /api/orders/:id/status` — owner et employé
- `GET /api/contact-messages` — owner uniquement
- `POST` / `PATCH` / `DELETE /api/menu-items` — owner uniquement
- `POST` / `GET` / `DELETE /api/employees` — owner uniquement

### Flux d'une commande type
1. Le client ajoute des pizzas au panier (`localStorage`, comme aujourd'hui)
2. Au paiement :
   - carte → Stripe traite le paiement, puis la commande est créée en base avec le
     statut "payée"
   - livraison → la commande est créée directement avec le statut "en attente,
     paiement à la livraison"
3. La commande apparaît immédiatement dans le dashboard
4. Le propriétaire ou l'employé met à jour le statut au fil de la préparation et de
   la livraison

## 4. Sécurité et gestion des erreurs

- Mots de passe hashés avec bcrypt, jamais stockés en clair
- Session admin via JWT signé, cookie `httpOnly` + `secure` (inaccessible en
  JavaScript côté client)
- Contrôle d'accès par rôle via middleware (ex : un employé appelant
  `DELETE /api/menu-items` reçoit une 403)
- Limitation des tentatives de connexion (anti-bruteforce, ex : 5 tentatives / 15
  min par IP)
- Validation des entrées sur chaque route avant d'écrire en base
- Aucune donnée de carte bancaire ne transite ni n'est stockée côté serveur — Stripe
  gère ça directement, le serveur ne reçoit qu'un jeton de confirmation
- Gestionnaire d'erreurs centralisé : messages clairs côté client, sans exposer de
  détails techniques internes

## 5. Tests

Tests automatisés ciblés sur les parties critiques (Jest + Supertest), pas une
suite exhaustive :
- création de commande
- login admin
- contrôle d'accès par rôle
- calcul du total panier

Complétés par un test manuel du flux complet avant mise en prod : ajout au panier →
commande → paiement test Stripe → apparition dans le dashboard → changement de
statut → vérification du message de contact dans le dashboard.

## 6. Logiciels à installer

- **Node.js** : déjà installé
- **PostgreSQL** : installeur officiel (postgresql.org)
- **Git** : pour versionner le projet (le dossier n'est pas encore un dépôt Git)
- **Stripe CLI** : nécessaire pour recevoir les webhooks Stripe en local pendant le
  développement
- **pgAdmin ou DBeaver (optionnel)** : visualisation des tables PostgreSQL —
  Prisma Studio (inclus gratuitement avec Prisma) remplit aussi ce rôle
- **Postman ou Insomnia (optionnel)** : test manuel des routes API

Le reste (Express, Prisma, bcrypt, jsonwebtoken, Stripe SDK, Jest...) s'installe
via `npm install`, sans installation séparée.
