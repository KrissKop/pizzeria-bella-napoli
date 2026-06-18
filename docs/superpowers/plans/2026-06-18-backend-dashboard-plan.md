# Backend + Dashboard Pizzeria Bella Napoli Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter un vrai backend (Node.js/Express/PostgreSQL/Prisma) et un dashboard admin au site statique existant, pour gérer réellement les commandes, le paiement (Stripe), le menu, les messages de contact et les comptes employés.

**Architecture:** Un serveur Express unique sert à la fois l'API REST (`/api/...`), les pages publiques existantes (`index.html`, `menu.html`, etc.) et un nouveau dashboard admin statique (`/admin`). PostgreSQL via Prisma stocke les données. Le panier reste géré côté client en `localStorage` jusqu'au passage de commande, point à partir duquel tout devient réel côté serveur.

**Tech Stack:** Node.js, Express, PostgreSQL, Prisma, bcrypt, jsonwebtoken, express-rate-limit, Stripe, Jest, Supertest.

## Global Constraints

- Toutes les routes API renvoient du JSON, jamais de HTML d'erreur.
- Aucune donnée de carte bancaire ne doit transiter ni être stockée côté serveur — uniquement Stripe.
- Les mots de passe ne sont jamais stockés en clair (bcrypt uniquement).
- Le fichier `.env` ne doit jamais être servi statiquement ni commité dans Git.
- Les statuts de commande sont : `en_attente`, `en_preparation`, `livree`, `annulee`. Le paiement (`paid: true/false`) est un champ booléen séparé du statut de préparation — une commande peut être `en_preparation` et déjà payée (correction par rapport au design initial, qui mélangeait paiement et statut de préparation dans un seul champ).
- Tous les textes visibles par l'utilisateur restent en français, cohérents avec le reste du site.
- Le site actuel propose certaines pizzas en deux tailles (Petite/Grande) avec deux prix. Le champ `priceLarge` (nullable) sur `MenuItem` préserve ce comportement : si présent, le frontend affiche un sélecteur de taille ; sinon, un seul prix s'affiche (correction par rapport au design initial, qui ne mentionnait qu'un seul prix par article).

---

## Phase A : Backend

### Task 1: Initialisation du serveur Express

**Files:**
- Create: `server/package.json`
- Create: `server/.env.example`
- Create: `server/.gitignore`
- Create: `server/src/app.js`
- Create: `server/src/index.js`
- Create: `server/tests/setupEnv.js`
- Test: `server/tests/health.test.js`

**Interfaces:**
- Produces: `createApp()` exporté depuis `server/src/app.js` — retourne une instance Express configurée (sans appel à `.listen()`, pour que les tests puissent l'utiliser directement avec Supertest sans démarrer un vrai serveur réseau).

- [ ] **Step 1: Créer le dossier serveur et son package.json**

```json
{
  "name": "pizzeria-bella-napoli-server",
  "version": "1.0.0",
  "private": true,
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js",
    "test": "jest",
    "prisma:migrate": "prisma migrate dev",
    "prisma:seed": "node prisma/seed.js"
  },
  "dependencies": {
    "@prisma/client": "^5.20.0",
    "bcrypt": "^5.1.1",
    "cookie-parser": "^1.4.6",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "express-rate-limit": "^7.4.0",
    "jsonwebtoken": "^9.0.2",
    "stripe": "^16.12.0"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "prisma": "^5.20.0",
    "supertest": "^7.0.0"
  },
  "jest": {
    "testEnvironment": "node",
    "setupFiles": [
      "<rootDir>/tests/setupEnv.js"
    ]
  }
}
```

Place ce fichier dans un nouveau dossier `server/` à la racine du projet (au même niveau que `index.html`, `css/`, `js/`).

- [ ] **Step 2: Installer les dépendances**

Run: `cd server && npm install`
Expected: `added X packages` sans erreur.

- [ ] **Step 3: Créer le fichier d'exemple de variables d'environnement**

```bash
# server/.env.example
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/pizzeria_bella_napoli"
JWT_SECRET="change-moi-en-une-longue-chaine-aleatoire"
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
PORT=3000
NODE_ENV="development"
```

- [ ] **Step 4: Créer le .gitignore du serveur**

```
node_modules/
.env
```

- [ ] **Step 5: Créer le fichier de configuration d'environnement pour les tests**

```javascript
// server/tests/setupEnv.js
require('dotenv').config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';
```

Ce fichier est chargé automatiquement par Jest avant chaque suite de tests (configuré dans `package.json` à l'étape 1) — il garantit que `JWT_SECRET` et les variables de `.env` sont disponibles dans tous les tests, y compris ceux qui n'appellent pas `dotenv` eux-mêmes.

- [ ] **Step 6: Écrire le test de santé qui doit échouer**

```javascript
// server/tests/health.test.js
const request = require('supertest');
const { createApp } = require('../src/app');

describe('GET /api/health', () => {
  it('renvoie 200 et un statut ok', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
```

- [ ] **Step 7: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/health.test.js`
Expected: FAIL — `Cannot find module '../src/app'`

- [ ] **Step 8: Implémenter src/app.js avec la route de santé**

```javascript
// server/src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');

function createApp() {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

module.exports = { createApp };
```

- [ ] **Step 9: Implémenter src/index.js qui démarre le serveur**

```javascript
// server/src/index.js
require('dotenv').config();
const { createApp } = require('./app');

const app = createApp();
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});
```

- [ ] **Step 10: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/health.test.js`
Expected: PASS

- [ ] **Step 11: Commit**

```bash
git add server/package.json server/.env.example server/.gitignore server/src/app.js server/src/index.js server/tests/setupEnv.js server/tests/health.test.js server/package-lock.json
git commit -m "feat(server): initialise le serveur Express avec route de santé"
```

---

### Task 2: Schéma de base de données PostgreSQL (Prisma)

**Files:**
- Create: `server/prisma/schema.prisma`
- Create: `server/src/db/client.js`
- Modify: `server/.env` (fichier local, non commité — créé à partir de `.env.example`)

**Interfaces:**
- Consumes: `DATABASE_URL` depuis `server/.env` (Task 1)
- Produces: `prisma` (client singleton) exporté depuis `server/src/db/client.js`, avec les modèles `user`, `menuItem`, `order`, `orderItem`, `contactMessage` accessibles via `prisma.<model>.findMany()/create()/update()/delete()`, etc.

- [ ] **Step 1: Créer la base de données PostgreSQL locale**

Run: `createdb pizzeria_bella_napoli`
Expected: aucune erreur (si la commande `createdb` n'est pas reconnue, utilise pgAdmin ou `psql -U postgres -c "CREATE DATABASE pizzeria_bella_napoli;"`)

- [ ] **Step 2: Créer le fichier .env local**

```bash
cp server/.env.example server/.env
```

Édite `server/.env` et remplace `USER:PASSWORD` par tes identifiants PostgreSQL réels (créés pendant l'installation de PostgreSQL), et `JWT_SECRET` par une chaîne aléatoire longue (ex: générée avec `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

- [ ] **Step 3: Écrire le schéma Prisma**

```prisma
// server/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  owner
  employee
}

enum OrderStatus {
  en_attente
  en_preparation
  livree
  annulee
}

model User {
  id           Int      @id @default(autoincrement())
  email        String   @unique
  passwordHash String
  name         String
  role         Role
  createdAt    DateTime @default(now())
}

model MenuItem {
  id          Int      @id @default(autoincrement())
  name        String   @unique
  description String
  category    String
  price       Float
  priceLarge  Float?
  image       String
  available   Boolean  @default(true)
  createdAt   DateTime @default(now())
}

model Order {
  id              Int         @id @default(autoincrement())
  customerName    String
  address         String
  phone           String
  paymentMethod   String
  status          OrderStatus @default(en_attente)
  paid            Boolean     @default(false)
  stripePaymentId String?
  total           Float
  createdAt       DateTime    @default(now())
  items           OrderItem[]
}

model OrderItem {
  id        Int   @id @default(autoincrement())
  order     Order @relation(fields: [orderId], references: [id], onDelete: Cascade)
  orderId   Int
  name      String
  quantity  Int
  unitPrice Float
}

model ContactMessage {
  id        Int      @id @default(autoincrement())
  name      String
  email     String
  message   String
  read      Boolean  @default(false)
  createdAt DateTime @default(now())
}
```

- [ ] **Step 4: Lancer la migration**

Run: `cd server && npx prisma migrate dev --name init`
Expected: `Your database is now in sync with your schema.` et un dossier `server/prisma/migrations/` créé.

- [ ] **Step 5: Créer le client Prisma partagé**

```javascript
// server/src/db/client.js
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
```

- [ ] **Step 6: Vérifier visuellement les tables (optionnel)**

Run: `cd server && npx prisma studio`
Expected: une interface web s'ouvre listant les tables `User`, `MenuItem`, `Order`, `OrderItem`, `ContactMessage` (vides).

- [ ] **Step 7: Commit**

```bash
git add server/prisma/schema.prisma server/prisma/migrations server/src/db/client.js
git commit -m "feat(server): ajoute le schéma de base de données Prisma et le client partagé"
```

Note : `server/.env` n'est pas commité (ignoré par `.gitignore` depuis Task 1) — chaque développeur le crée localement à partir de `.env.example`.

---

### Task 3: Script de seed (menu existant + compte propriétaire)

**Files:**
- Create: `server/prisma/seed.js`

**Interfaces:**
- Consumes: `prisma` client (Task 2), modèles `MenuItem` et `User`
- Produces: rien consommé par d'autres tasks directement, mais remplit la base utilisée par les tests manuels et le dashboard.

- [ ] **Step 1: Écrire le script de seed**

```javascript
// server/prisma/seed.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const MENU_ITEMS = [
  { name: 'Margherita', description: 'Tomate, mozzarella, basilic frais', category: 'pizza', price: 12, priceLarge: 15, image: 'images/pizzas/margherita.jpg' },
  { name: 'Diavola', description: 'Tomate, mozzarella, jambon, piment', category: 'pizza', price: 14, priceLarge: 17, image: 'images/pizzas/diavola.jpg' },
  { name: 'Quattro Formaggi', description: 'Mozzarella, gorgonzola, parmesan, ricotta', category: 'pizza', price: 15, priceLarge: 18, image: 'images/pizzas/quattro-formaggi.jpg' },
  { name: 'Prosciutto e Funghi', description: 'Tomate, mozzarella, jambon cru, champignons', category: 'pizza', price: 16, priceLarge: 19, image: 'images/pizzas/prosciutto-funghi.jpg' },
  { name: 'Végétarienne', description: 'Tomate, mozzarella, poivrons, olives, aubergines', category: 'pizza', price: 14, priceLarge: 17, image: 'images/pizzas/vegetariana.jpg' },
  { name: 'Calzone', description: 'Tomate, mozzarella, jambon, champignons (pliée)', category: 'pizza', price: 13, priceLarge: null, image: 'images/pizzas/calzone.jpg' },
  { name: 'Spaghetti Carbonara', description: 'Pâtes, œuf, lardons, parmesan, poivre', category: 'pasta', price: 14, priceLarge: null, image: 'images/autres/spaghetti-carbonara.jpg' },
  { name: 'Lasagnes', description: 'Pâtes, viande hachée, béchamel, fromage', category: 'pasta', price: 16, priceLarge: null, image: 'images/autres/lasagna.jpg' },
  { name: 'Tiramisu', description: 'Biscuits, café, mascarpone, cacao', category: 'dessert', price: 6, priceLarge: null, image: 'images/autres/tiramisu.jpg' },
  { name: 'Panna Cotta', description: 'Crème, vanille, coulis de fruits rouges', category: 'dessert', price: 7, priceLarge: null, image: 'images/autres/panna-cotta.jpg' },
  { name: 'Soda (33cl)', description: 'Coca, Fanta, Sprite', category: 'drink', price: 3, priceLarge: null, image: 'images/autres/soda.jpg' },
  { name: 'Eau (1L)', description: 'Plate ou gazeuse', category: 'drink', price: 2, priceLarge: null, image: 'images/autres/eau.jpg' },
];

async function main() {
  for (const item of MENU_ITEMS) {
    await prisma.menuItem.upsert({
      where: { name: item.name },
      update: item,
      create: item,
    });
  }

  const ownerEmail = process.env.OWNER_EMAIL || 'proprietaire@bellanapoli.fr';
  const ownerPassword = process.env.OWNER_PASSWORD || 'ChangeMoi123!';
  const passwordHash = await bcrypt.hash(ownerPassword, 10);

  await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: { email: ownerEmail, passwordHash, name: 'Propriétaire', role: 'owner' },
  });

  console.log(`Compte propriétaire prêt : ${ownerEmail} / ${ownerPassword}`);
  console.log('IMPORTANT : change ce mot de passe dès la première connexion au dashboard.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 2: Lancer le seed**

Run: `cd server && npm run prisma:seed`
Expected: `Compte propriétaire prêt : proprietaire@bellanapoli.fr / ChangeMoi123!` suivi de l'avertissement à changer le mot de passe.

- [ ] **Step 3: Vérifier les données insérées**

Run: `cd server && npx prisma studio`
Expected: la table `MenuItem` contient 12 lignes, la table `User` contient 1 ligne avec `role = owner`.

- [ ] **Step 4: Commit**

```bash
git add server/prisma/seed.js
git commit -m "feat(server): ajoute le script de seed (menu existant + compte propriétaire)"
```

---

### Task 4: Utilitaires mot de passe et JWT

**Files:**
- Create: `server/src/utils/password.js`
- Create: `server/src/utils/jwt.js`
- Test: `server/tests/utils/password.test.js`
- Test: `server/tests/utils/jwt.test.js`

**Interfaces:**
- Produces: `hashPassword(plain) -> Promise<string>`, `verifyPassword(plain, hash) -> Promise<boolean>` depuis `server/src/utils/password.js` ; `signToken(payload) -> string`, `verifyToken(token) -> payload` depuis `server/src/utils/jwt.js`.

- [ ] **Step 1: Écrire les tests qui doivent échouer**

```javascript
// server/tests/utils/password.test.js
const { hashPassword, verifyPassword } = require('../../src/utils/password');

describe('password utils', () => {
  it('hash puis vérifie correctement un mot de passe', async () => {
    const hash = await hashPassword('motdepasse123');
    expect(hash).not.toBe('motdepasse123');
    expect(await verifyPassword('motdepasse123', hash)).toBe(true);
  });

  it('rejette un mauvais mot de passe', async () => {
    const hash = await hashPassword('motdepasse123');
    expect(await verifyPassword('mauvais', hash)).toBe(false);
  });
});
```

```javascript
// server/tests/utils/jwt.test.js
const { signToken, verifyToken } = require('../../src/utils/jwt');

describe('jwt utils', () => {
  it('signe puis vérifie un token valide', () => {
    const token = signToken({ id: 1, role: 'owner' });
    const payload = verifyToken(token);
    expect(payload.id).toBe(1);
    expect(payload.role).toBe('owner');
  });

  it('rejette un token invalide', () => {
    expect(() => verifyToken('token-invalide')).toThrow();
  });
});
```

- [ ] **Step 2: Lancer les tests pour vérifier qu'ils échouent**

Run: `cd server && npx jest tests/utils`
Expected: FAIL — `Cannot find module '../../src/utils/password'` et `'../../src/utils/jwt'`

- [ ] **Step 3: Implémenter password.js**

```javascript
// server/src/utils/password.js
const bcrypt = require('bcrypt');

async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

module.exports = { hashPassword, verifyPassword };
```

- [ ] **Step 4: Implémenter jwt.js**

```javascript
// server/src/utils/jwt.js
const jwt = require('jsonwebtoken');

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '8h' });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = { signToken, verifyToken };
```

- [ ] **Step 5: Lancer les tests pour vérifier qu'ils passent**

Run: `cd server && npx jest tests/utils`
Expected: PASS (4 tests)

- [ ] **Step 6: Commit**

```bash
git add server/src/utils/password.js server/src/utils/jwt.js server/tests/utils
git commit -m "feat(server): ajoute les utilitaires de hash de mot de passe et de JWT"
```

---

### Task 5: Middlewares d'authentification et de validation

**Files:**
- Create: `server/src/middleware/auth.js`
- Create: `server/src/middleware/requireRole.js`
- Create: `server/src/middleware/errorHandler.js`
- Create: `server/src/utils/validate.js`
- Test: `server/tests/middleware/auth.test.js`
- Test: `server/tests/middleware/requireRole.test.js`
- Test: `server/tests/utils/validate.test.js`

**Interfaces:**
- Consumes: `verifyToken` (Task 4)
- Produces: `requireAuth(req, res, next)` — vérifie le cookie `token`, peuple `req.user = { id, role, name }` ou renvoie 401 ; `requireRole(...roles)(req, res, next)` — renvoie 403 si `req.user.role` n'est pas dans `roles` ; `errorHandler(err, req, res, next)` — gestionnaire d'erreurs centralisé Express (4 arguments) ; `requireFields(body, fields)` — lève une erreur `status: 400` si un champ listé est absent/vide ; `isValidEmail(email) -> boolean`.

- [ ] **Step 1: Écrire les tests qui doivent échouer**

```javascript
// server/tests/middleware/auth.test.js
const { requireAuth } = require('../../src/middleware/auth');
const { signToken } = require('../../src/utils/jwt');

function mockRes() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

describe('requireAuth', () => {
  it('renvoie 401 sans cookie token', () => {
    const req = { cookies: {} };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('peuple req.user avec un token valide et appelle next', () => {
    const token = signToken({ id: 1, role: 'owner', name: 'Test' });
    const req = { cookies: { token } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.role).toBe('owner');
  });

  it('renvoie 401 avec un token invalide', () => {
    const req = { cookies: { token: 'invalide' } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
```

```javascript
// server/tests/middleware/requireRole.test.js
const { requireRole } = require('../../src/middleware/requireRole');

function mockRes() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

describe('requireRole', () => {
  it("laisse passer un rôle autorisé", () => {
    const middleware = requireRole('owner', 'employee');
    const req = { user: { role: 'employee' } };
    const res = mockRes();
    const next = jest.fn();
    middleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('renvoie 403 pour un rôle non autorisé', () => {
    const middleware = requireRole('owner');
    const req = { user: { role: 'employee' } };
    const res = mockRes();
    const next = jest.fn();
    middleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
```

```javascript
// server/tests/utils/validate.test.js
const { requireFields, isValidEmail } = require('../../src/utils/validate');

describe('requireFields', () => {
  it('ne lève pas d\'erreur si tous les champs sont présents', () => {
    expect(() => requireFields({ name: 'Jean', email: 'a@b.com' }, ['name', 'email'])).not.toThrow();
  });

  it('lève une erreur 400 si un champ est manquant', () => {
    try {
      requireFields({ name: 'Jean' }, ['name', 'email']);
      throw new Error('aurait dû lever une erreur');
    } catch (err) {
      expect(err.status).toBe(400);
      expect(err.message).toContain('email');
    }
  });
});

describe('isValidEmail', () => {
  it('valide un email correct', () => {
    expect(isValidEmail('jean@bellanapoli.fr')).toBe(true);
  });

  it('rejette un email incorrect', () => {
    expect(isValidEmail('pas-un-email')).toBe(false);
  });
});
```

- [ ] **Step 2: Lancer les tests pour vérifier qu'ils échouent**

Run: `cd server && npx jest tests/middleware tests/utils/validate.test.js`
Expected: FAIL — modules introuvables

- [ ] **Step 3: Implémenter auth.js**

```javascript
// server/src/middleware/auth.js
const { verifyToken } = require('../utils/jwt');

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Connexion requise' });
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session invalide ou expirée' });
  }
}

module.exports = { requireAuth };
```

- [ ] **Step 4: Implémenter requireRole.js**

```javascript
// server/src/middleware/requireRole.js
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    next();
  };
}

module.exports = { requireRole };
```

- [ ] **Step 5: Implémenter errorHandler.js**

```javascript
// server/src/middleware/errorHandler.js
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status === 500) {
    console.error(err);
  }
  res.status(status).json({ error: status === 500 ? 'Erreur serveur' : err.message });
}

module.exports = { errorHandler };
```

- [ ] **Step 6: Implémenter validate.js**

```javascript
// server/src/utils/validate.js
function requireFields(body, fields) {
  const missing = fields.filter((field) => body[field] === undefined || body[field] === null || String(body[field]).trim() === '');
  if (missing.length > 0) {
    const err = new Error(`Champs requis manquants : ${missing.join(', ')}`);
    err.status = 400;
    throw err;
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { requireFields, isValidEmail };
```

- [ ] **Step 7: Lancer les tests pour vérifier qu'ils passent**

Run: `cd server && npx jest tests/middleware tests/utils/validate.test.js`
Expected: PASS (9 tests)

- [ ] **Step 8: Commit**

```bash
git add server/src/middleware server/src/utils/validate.js server/tests/middleware server/tests/utils/validate.test.js
git commit -m "feat(server): ajoute les middlewares d'authentification, de rôle et de validation"
```

---

### Task 6: Routes de connexion/déconnexion avec limitation de tentatives

**Files:**
- Create: `server/src/middleware/loginRateLimit.js`
- Create: `server/src/routes/auth.js`
- Modify: `server/src/app.js` — monte le router sur `/api/auth`
- Test: `server/tests/routes/auth.test.js`

**Interfaces:**
- Consumes: `prisma` (Task 2), `verifyPassword` (Task 4), `signToken` (Task 4), `requireFields` (Task 5)
- Produces: `POST /api/auth/login` → `{ id, name, role }` + cookie `token` (httpOnly) ; `POST /api/auth/logout` → 204 et supprime le cookie.

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/routes/auth.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { hashPassword } = require('../../src/utils/password');

describe('POST /api/auth/login', () => {
  const email = 'test-auth@bellanapoli.fr';
  const password = 'MotDePasseTest123!';

  beforeAll(async () => {
    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: { email, passwordHash, name: 'Test Auth', role: 'owner' },
    });
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { email } });
    await prisma.$disconnect();
  });

  it('connecte avec les bons identifiants et pose un cookie token', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('owner');
    expect(res.headers['set-cookie'][0]).toMatch(/token=/);
  });

  it('refuse un mauvais mot de passe', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email, password: 'mauvais' });
    expect(res.status).toBe(401);
  });

  it('refuse un email inconnu', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'inconnu@bellanapoli.fr', password });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('supprime le cookie token', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/auth.test.js`
Expected: FAIL — la route `/api/auth/login` n'existe pas (404)

- [ ] **Step 3: Implémenter le rate limiter de connexion**

```javascript
// server/src/middleware/loginRateLimit.js
const rateLimit = require('express-rate-limit');

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives de connexion, réessayez dans quelques minutes' },
});

module.exports = { loginRateLimit };
```

- [ ] **Step 4: Implémenter les routes d'authentification**

```javascript
// server/src/routes/auth.js
const express = require('express');
const prisma = require('../db/client');
const { verifyPassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const { requireFields } = require('../utils/validate');
const { loginRateLimit } = require('../middleware/loginRateLimit');

const router = express.Router();

router.post('/login', loginRateLimit, async (req, res, next) => {
  try {
    requireFields(req.body, ['email', 'password']);
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (!user) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }
    const valid = await verifyPassword(req.body.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }
    const token = signToken({ id: user.id, role: user.role, name: user.name });
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 8 * 60 * 60 * 1000,
    });
    res.json({ id: user.id, name: user.name, role: user.role });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.status(204).end();
});

module.exports = router;
```

- [ ] **Step 5: Monter le router dans app.js**

```javascript
// server/src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
```

Note : `errorHandler` est monté ici pour la première fois — il doit toujours être le **dernier** `app.use()`, après toutes les routes, pour capturer leurs erreurs.

- [ ] **Step 6: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/auth.test.js`
Expected: PASS (4 tests)

- [ ] **Step 7: Commit**

```bash
git add server/src/middleware/loginRateLimit.js server/src/routes/auth.js server/src/app.js server/tests/routes/auth.test.js
git commit -m "feat(server): ajoute la connexion/déconnexion admin avec limitation anti-bruteforce"
```

---

### Task 7: Route publique du menu

**Files:**
- Create: `server/src/routes/menu.js`
- Modify: `server/src/app.js` — monte le router sur `/api/menu`
- Test: `server/tests/routes/menu.test.js`

**Interfaces:**
- Produces: `GET /api/menu` → tableau des `MenuItem` où `available: true`.

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/routes/menu.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('GET /api/menu', () => {
  const name = 'Test Pizza Temporaire';

  beforeAll(async () => {
    await prisma.menuItem.create({
      data: { name, description: 'desc', category: 'pizza', price: 10, image: 'images/test.jpg' },
    });
  });

  afterAll(async () => {
    await prisma.menuItem.delete({ where: { name } });
    await prisma.$disconnect();
  });

  it('renvoie la liste des articles disponibles, incluant le nouvel article', async () => {
    const app = createApp();
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.some((item) => item.name === name)).toBe(true);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/menu.test.js`
Expected: FAIL — 404, la route n'existe pas

- [ ] **Step 3: Implémenter la route**

```javascript
// server/src/routes/menu.js
const express = require('express');
const prisma = require('../db/client');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const items = await prisma.menuItem.findMany({
      where: { available: true },
      orderBy: { id: 'asc' },
    });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 4: Monter le router dans app.js**

```javascript
// server/src/app.js
const menuRoutes = require('./routes/menu');
// ... (en haut du fichier, avec les autres imports de routes)

// app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
```

Ajoute la ligne `const menuRoutes = require('./routes/menu');` avec les autres imports, et `app.use('/api/menu', menuRoutes);` juste après `app.use('/api/auth', authRoutes);`, toujours avant `app.use(errorHandler)`.

- [ ] **Step 5: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/menu.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add server/src/routes/menu.js server/src/app.js server/tests/routes/menu.test.js
git commit -m "feat(server): ajoute la route publique GET /api/menu"
```

---

### Task 8: Gestion du menu par le propriétaire (CRUD)

**Files:**
- Create: `server/src/routes/menuItems.js`
- Modify: `server/src/app.js` — monte le router sur `/api/menu-items`
- Test: `server/tests/routes/menuItems.test.js`

**Interfaces:**
- Consumes: `requireAuth`, `requireRole` (Task 5), `signToken` (Task 4, pour les tests)
- Produces: `POST /api/menu-items` → 201 + article créé ; `PATCH /api/menu-items/:id` → 200 + article modifié ; `DELETE /api/menu-items/:id` → 204. Toutes réservées au rôle `owner`.

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/routes/menuItems.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/menu-items', () => {
  const ownerToken = signToken({ id: 999, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 998, role: 'employee', name: 'Employee Test' });
  let createdId;

  afterAll(async () => {
    if (createdId) {
      await prisma.menuItem.delete({ where: { id: createdId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('refuse la création à un employé (403)', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${employeeToken}`)
      .send({ name: 'Article Test Refuse', description: 'd', category: 'pizza', price: 9, image: 'images/test2.jpg' });
    expect(res.status).toBe(403);
  });

  it('permet à un propriétaire de créer un article', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${ownerToken}`)
      .send({ name: 'Article Test Owner', description: 'd', category: 'pizza', price: 9, image: 'images/test2.jpg' });
    expect(res.status).toBe(201);
    createdId = res.body.id;
  });

  it('permet à un propriétaire de modifier le prix', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/menu-items/${createdId}`)
      .set('Cookie', `token=${ownerToken}`)
      .send({ price: 11 });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(11);
  });

  it('permet à un propriétaire de supprimer un article', async () => {
    const app = createApp();
    const res = await request(app)
      .delete(`/api/menu-items/${createdId}`)
      .set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(204);
    createdId = null;
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/menuItems.test.js`
Expected: FAIL — 404, la route n'existe pas

- [ ] **Step 3: Implémenter la route**

```javascript
// server/src/routes/menuItems.js
const express = require('express');
const prisma = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { requireFields } = require('../utils/validate');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['name', 'description', 'category', 'price', 'image']);
    const item = await prisma.menuItem.create({
      data: {
        name: req.body.name,
        description: req.body.description,
        category: req.body.category,
        price: Number(req.body.price),
        priceLarge: req.body.priceLarge ? Number(req.body.priceLarge) : null,
        image: req.body.image,
        available: req.body.available !== undefined ? req.body.available : true,
      },
    });
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const item = await prisma.menuItem.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.menuItem.delete({ where: { id: Number(req.params.id) } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 4: Monter le router dans app.js**

Ajoute `const menuItemsRoutes = require('./routes/menuItems');` avec les autres imports, et `app.use('/api/menu-items', menuItemsRoutes);` juste après `app.use('/api/menu', menuRoutes);`.

- [ ] **Step 5: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/menuItems.test.js`
Expected: PASS (4 tests)

- [ ] **Step 6: Commit**

```bash
git add server/src/routes/menuItems.js server/src/app.js server/tests/routes/menuItems.test.js
git commit -m "feat(server): ajoute la gestion du menu réservée au propriétaire"
```

---

### Task 9: Calcul du total panier et création de commande

**Files:**
- Create: `server/src/utils/cart.js`
- Create: `server/src/routes/orders.js`
- Modify: `server/src/app.js` — monte le router sur `/api/orders`
- Test: `server/tests/utils/cart.test.js`
- Test: `server/tests/routes/orders.test.js`

**Interfaces:**
- Produces: `computeOrderTotal(items) -> number` depuis `server/src/utils/cart.js` (utilisé aussi par Task 10) ; `POST /api/orders` → 201 + commande créée avec ses `items`, statut initial `en_attente`.

- [ ] **Step 1: Écrire le test du calcul de total qui doit échouer**

```javascript
// server/tests/utils/cart.test.js
const { computeOrderTotal } = require('../../src/utils/cart');

describe('computeOrderTotal', () => {
  it('additionne les articles et ajoute les frais de livraison', () => {
    const total = computeOrderTotal([
      { price: 12, quantity: 2 },
      { price: 3, quantity: 1 },
    ]);
    expect(total).toBe(12 * 2 + 3 + 2);
  });

  it('renvoie seulement les frais de livraison pour un panier vide', () => {
    expect(computeOrderTotal([])).toBe(2);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/utils/cart.test.js`
Expected: FAIL — `Cannot find module '../../src/utils/cart'`

- [ ] **Step 3: Implémenter cart.js**

```javascript
// server/src/utils/cart.js
const DELIVERY_FEE = 2;

function computeOrderTotal(items) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return subtotal + DELIVERY_FEE;
}

module.exports = { computeOrderTotal, DELIVERY_FEE };
```

- [ ] **Step 4: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/utils/cart.test.js`
Expected: PASS

- [ ] **Step 5: Écrire le test de création de commande qui doit échouer**

```javascript
// server/tests/routes/orders.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('POST /api/orders', () => {
  let createdId;

  afterAll(async () => {
    if (createdId) {
      await prisma.order.delete({ where: { id: createdId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('refuse un panier vide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/orders').send({
      customerName: 'Jean Dupont',
      address: '1 rue Test',
      phone: '0600000000',
      paymentMethod: 'cash',
      items: [],
    });
    expect(res.status).toBe(400);
  });

  it('crée une commande et calcule le total avec les frais de livraison', async () => {
    const app = createApp();
    const res = await request(app).post('/api/orders').send({
      customerName: 'Jean Dupont',
      address: '1 rue Test',
      phone: '0600000000',
      paymentMethod: 'cash',
      items: [{ name: 'Margherita (Petite)', price: 12, quantity: 2 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(26);
    expect(res.body.status).toBe('en_attente');
    expect(res.body.items).toHaveLength(1);
    createdId = res.body.id;
  });
});
```

- [ ] **Step 6: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/orders.test.js`
Expected: FAIL — 404, la route n'existe pas

- [ ] **Step 7: Implémenter la route de création de commande**

```javascript
// server/src/routes/orders.js
const express = require('express');
const prisma = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { requireFields } = require('../utils/validate');
const { computeOrderTotal } = require('../utils/cart');

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['customerName', 'address', 'phone', 'paymentMethod', 'items']);
    if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
      const err = new Error('Le panier est vide');
      err.status = 400;
      throw err;
    }

    const total = computeOrderTotal(req.body.items);

    const order = await prisma.order.create({
      data: {
        customerName: req.body.customerName,
        address: req.body.address,
        phone: req.body.phone,
        paymentMethod: req.body.paymentMethod,
        total,
        stripePaymentId: req.body.stripePaymentId || null,
        items: {
          create: req.body.items.map((item) => ({
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.price,
          })),
        },
      },
      include: { items: true },
    });

    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 8: Monter le router dans app.js**

Ajoute `const ordersRoutes = require('./routes/orders');` avec les autres imports, et `app.use('/api/orders', ordersRoutes);` juste après `app.use('/api/menu-items', menuItemsRoutes);`.

- [ ] **Step 9: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/orders.test.js`
Expected: PASS (2 tests)

- [ ] **Step 10: Commit**

```bash
git add server/src/utils/cart.js server/src/routes/orders.js server/src/app.js server/tests/utils/cart.test.js server/tests/routes/orders.test.js
git commit -m "feat(server): ajoute le calcul du total panier et la création de commande"
```

---

### Task 10: Consultation et mise à jour du statut des commandes

**Files:**
- Modify: `server/src/routes/orders.js` — ajoute `GET /` et `PATCH /:id/status`
- Modify: `server/tests/routes/orders.test.js` — ajoute le test du nouveau comportement

**Interfaces:**
- Consumes: `requireAuth`, `requireRole` (Task 5), `signToken` (Task 4, pour les tests)
- Produces: `GET /api/orders` → liste des commandes (owner et employee) ; `PATCH /api/orders/:id/status` → commande mise à jour (owner et employee).

- [ ] **Step 1: Ajouter le test qui doit échouer**

Ajoute en haut de `server/tests/routes/orders.test.js`, avec les imports existants :

```javascript
const { signToken } = require('../../src/utils/jwt');
```

Puis ajoute ce bloc à la fin du fichier, après le `describe('POST /api/orders', ...)` existant :

```javascript
describe('GET /api/orders et PATCH /api/orders/:id/status', () => {
  const ownerToken = signToken({ id: 997, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 996, role: 'employee', name: 'Employee Test' });
  let orderId;

  beforeAll(async () => {
    const order = await prisma.order.create({
      data: {
        customerName: 'Marie Test',
        address: '2 rue Test',
        phone: '0600000001',
        paymentMethod: 'cash',
        total: 14,
        items: { create: [{ name: 'Soda', quantity: 1, unitPrice: 3 }] },
      },
    });
    orderId = order.id;
  });

  afterAll(async () => {
    await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
  });

  it('refuse la liste des commandes sans connexion (401)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(401);
  });

  it('renvoie les commandes pour un employé connecté', async () => {
    const app = createApp();
    const res = await request(app).get('/api/orders').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((o) => o.id === orderId)).toBe(true);
  });

  it('permet à un employé de changer le statut', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Cookie', `token=${employeeToken}`)
      .send({ status: 'en_preparation' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('en_preparation');
  });

  it('refuse un statut invalide', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Cookie', `token=${ownerToken}`)
      .send({ status: 'pas-un-statut' });
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/orders.test.js`
Expected: FAIL — `GET /api/orders` renvoie 404

- [ ] **Step 3: Ajouter les routes dans orders.js**

Ajoute ce code dans `server/src/routes/orders.js`, juste avant `module.exports = router;` :

```javascript
const VALID_STATUSES = ['en_attente', 'en_preparation', 'livree', 'annulee'];

router.get('/', requireAuth, requireRole('owner', 'employee'), async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, requireRole('owner', 'employee'), async (req, res, next) => {
  try {
    requireFields(req.body, ['status']);
    if (!VALID_STATUSES.includes(req.body.status)) {
      const err = new Error('Statut invalide');
      err.status = 400;
      throw err;
    }
    const order = await prisma.order.update({
      where: { id: Number(req.params.id) },
      data: { status: req.body.status },
    });
    res.json(order);
  } catch (err) {
    next(err);
  }
});
```

- [ ] **Step 4: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/orders.test.js`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/orders.js server/tests/routes/orders.test.js
git commit -m "feat(server): ajoute la consultation et la mise à jour du statut des commandes"
```

---

### Task 11: Messages de contact

**Files:**
- Create: `server/src/routes/contact.js`
- Create: `server/src/routes/contactMessages.js`
- Modify: `server/src/app.js` — monte les deux routers
- Test: `server/tests/routes/contact.test.js`
- Test: `server/tests/routes/contactMessages.test.js`

**Interfaces:**
- Produces: `POST /api/contact` → 201 (public) ; `GET /api/contact-messages` → liste (owner) ; `PATCH /api/contact-messages/:id` → marque `read: true` (owner).

- [ ] **Step 1: Écrire les tests qui doivent échouer**

```javascript
// server/tests/routes/contact.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('POST /api/contact', () => {
  let createdId;

  afterAll(async () => {
    if (createdId) await prisma.contactMessage.delete({ where: { id: createdId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('refuse un email invalide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({ name: 'Jean', email: 'pas-un-email', message: 'Bonjour' });
    expect(res.status).toBe(400);
  });

  it('enregistre un message valide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({ name: 'Jean', email: 'jean@test.fr', message: 'Bonjour' });
    expect(res.status).toBe(201);
    expect(res.body.read).toBe(false);
    createdId = res.body.id;
  });
});
```

```javascript
// server/tests/routes/contactMessages.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/contact-messages', () => {
  const ownerToken = signToken({ id: 995, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 994, role: 'employee', name: 'Employee Test' });
  let messageId;

  beforeAll(async () => {
    const message = await prisma.contactMessage.create({
      data: { name: 'Test', email: 'test@test.fr', message: 'Message test' },
    });
    messageId = message.id;
  });

  afterAll(async () => {
    await prisma.contactMessage.delete({ where: { id: messageId } }).catch(() => {});
  });

  it('refuse un employé (403)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/contact-messages').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(403);
  });

  it('renvoie les messages pour le propriétaire', async () => {
    const app = createApp();
    const res = await request(app).get('/api/contact-messages').set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((m) => m.id === messageId)).toBe(true);
  });

  it('marque un message comme lu', async () => {
    const app = createApp();
    const res = await request(app).patch(`/api/contact-messages/${messageId}`).set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.read).toBe(true);
  });
});
```

- [ ] **Step 2: Lancer les tests pour vérifier qu'ils échouent**

Run: `cd server && npx jest tests/routes/contact.test.js tests/routes/contactMessages.test.js`
Expected: FAIL — 404, les routes n'existent pas

- [ ] **Step 3: Implémenter contact.js**

```javascript
// server/src/routes/contact.js
const express = require('express');
const prisma = require('../db/client');
const { requireFields, isValidEmail } = require('../utils/validate');

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['name', 'email', 'message']);
    if (!isValidEmail(req.body.email)) {
      const err = new Error('Email invalide');
      err.status = 400;
      throw err;
    }
    const message = await prisma.contactMessage.create({
      data: { name: req.body.name, email: req.body.email, message: req.body.message },
    });
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 4: Implémenter contactMessages.js**

```javascript
// server/src/routes/contactMessages.js
const express = require('express');
const prisma = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', async (req, res, next) => {
  try {
    const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(messages);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const message = await prisma.contactMessage.update({
      where: { id: Number(req.params.id) },
      data: { read: true },
    });
    res.json(message);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 5: Monter les routers dans app.js**

Ajoute les imports `const contactRoutes = require('./routes/contact');` et `const contactMessagesRoutes = require('./routes/contactMessages');`, puis `app.use('/api/contact', contactRoutes);` et `app.use('/api/contact-messages', contactMessagesRoutes);` juste après `app.use('/api/orders', ordersRoutes);`.

- [ ] **Step 6: Lancer les tests pour vérifier qu'ils passent**

Run: `cd server && npx jest tests/routes/contact.test.js tests/routes/contactMessages.test.js`
Expected: PASS (5 tests)

- [ ] **Step 7: Commit**

```bash
git add server/src/routes/contact.js server/src/routes/contactMessages.js server/src/app.js server/tests/routes/contact.test.js server/tests/routes/contactMessages.test.js
git commit -m "feat(server): ajoute la réception et la consultation des messages de contact"
```

---

### Task 12: Gestion des comptes employés

**Files:**
- Create: `server/src/routes/employees.js`
- Modify: `server/src/app.js` — monte le router sur `/api/employees`
- Test: `server/tests/routes/employees.test.js`

**Interfaces:**
- Produces: `GET /api/employees` → liste (sans `passwordHash`) ; `POST /api/employees` → 201, crée un compte `role: employee` ; `DELETE /api/employees/:id` → 204. Toutes réservées au rôle `owner`.

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/routes/employees.test.js
const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/employees', () => {
  const ownerToken = signToken({ id: 993, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 992, role: 'employee', name: 'Employee Test' });
  let createdId;

  afterAll(async () => {
    if (createdId) await prisma.user.delete({ where: { id: createdId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('refuse un employé qui tente de lister les employés (403)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/employees').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(403);
  });

  it('permet au propriétaire de créer un employé', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/employees')
      .set('Cookie', `token=${ownerToken}`)
      .send({ email: 'employe-test@bellanapoli.fr', password: 'MotDePasse123!', name: 'Employé Test' });
    expect(res.status).toBe(201);
    expect(res.body.passwordHash).toBeUndefined();
    createdId = res.body.id;
  });

  it("liste l'employé créé", async () => {
    const app = createApp();
    const res = await request(app).get('/api/employees').set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((e) => e.id === createdId)).toBe(true);
  });

  it("supprime l'employé", async () => {
    const app = createApp();
    const res = await request(app).delete(`/api/employees/${createdId}`).set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(204);
    createdId = null;
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/employees.test.js`
Expected: FAIL — 404, la route n'existe pas

- [ ] **Step 3: Implémenter la route**

```javascript
// server/src/routes/employees.js
const express = require('express');
const prisma = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { requireFields, isValidEmail } = require('../utils/validate');
const { hashPassword } = require('../utils/password');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', async (req, res, next) => {
  try {
    const employees = await prisma.user.findMany({
      where: { role: 'employee' },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    res.json(employees);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['email', 'password', 'name']);
    if (!isValidEmail(req.body.email)) {
      const err = new Error('Email invalide');
      err.status = 400;
      throw err;
    }
    const passwordHash = await hashPassword(req.body.password);
    const employee = await prisma.user.create({
      data: { email: req.body.email, passwordHash, name: req.body.name, role: 'employee' },
      select: { id: true, email: true, name: true },
    });
    res.status(201).json(employee);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: Number(req.params.id) } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 4: Monter le router dans app.js**

Ajoute `const employeesRoutes = require('./routes/employees');` avec les autres imports, et `app.use('/api/employees', employeesRoutes);` juste après `app.use('/api/contact-messages', contactMessagesRoutes);`.

- [ ] **Step 5: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/employees.test.js`
Expected: PASS (4 tests)

- [ ] **Step 6: Commit**

```bash
git add server/src/routes/employees.js server/src/app.js server/tests/routes/employees.test.js
git commit -m "feat(server): ajoute la gestion des comptes employés réservée au propriétaire"
```

---

### Task 13: Intégration Stripe (paiement par carte)

**Files:**
- Create: `server/src/routes/payments.js`
- Create: `server/src/routes/paymentsWebhook.js`
- Modify: `server/src/app.js` — réécriture complète pour respecter l'ordre des middlewares (le webhook Stripe a besoin du corps brut de la requête, donc sa route doit être déclarée **avant** `express.json()`)
- Test: `server/tests/routes/payments.test.js`

**Interfaces:**
- Produces: `POST /api/payments/create-intent` → `{ clientSecret, paymentIntentId }` ; `POST /api/payments/webhook` → `{ received: true }`, met `paid: true` sur la commande correspondante quand Stripe confirme `payment_intent.succeeded`.

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/routes/payments.test.js
jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    paymentIntents: {
      create: jest.fn().mockResolvedValue({ id: 'pi_test_123', client_secret: 'secret_test_123' }),
    },
    webhooks: {
      constructEvent: jest.fn((body) => JSON.parse(body)),
    },
  }));
});

const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('POST /api/payments/create-intent', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('refuse sans montant', async () => {
    const app = createApp();
    const res = await request(app).post('/api/payments/create-intent').send({});
    expect(res.status).toBe(400);
  });

  it('crée une intention de paiement', async () => {
    const app = createApp();
    const res = await request(app).post('/api/payments/create-intent').send({ amount: 26 });
    expect(res.status).toBe(200);
    expect(res.body.clientSecret).toBe('secret_test_123');
    expect(res.body.paymentIntentId).toBe('pi_test_123');
  });
});

describe('POST /api/payments/webhook', () => {
  let orderId;

  beforeAll(async () => {
    const order = await prisma.order.create({
      data: {
        customerName: 'Webhook Test',
        address: '3 rue Test',
        phone: '0600000002',
        paymentMethod: 'card',
        total: 20,
        stripePaymentId: 'pi_test_123',
        items: { create: [{ name: 'Tiramisu', quantity: 1, unitPrice: 6 }] },
      },
    });
    orderId = order.id;
  });

  afterAll(async () => {
    await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
  });

  it('marque la commande comme payée à la réception de payment_intent.succeeded', async () => {
    const app = createApp();
    const payload = JSON.stringify({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_test_123' } },
    });
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'fake-signature')
      .send(payload);
    expect(res.status).toBe(200);

    const updated = await prisma.order.findUnique({ where: { id: orderId } });
    expect(updated.paid).toBe(true);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/payments.test.js`
Expected: FAIL — 404, les routes n'existent pas

- [ ] **Step 3: Implémenter payments.js (création d'intention de paiement)**

```javascript
// server/src/routes/payments.js
const express = require('express');
const Stripe = require('stripe');
const { requireFields } = require('../utils/validate');

const router = express.Router();

router.post('/create-intent', async (req, res, next) => {
  try {
    requireFields(req.body, ['amount']);
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(req.body.amount * 100),
      currency: 'eur',
    });
    res.json({ clientSecret: intent.client_secret, paymentIntentId: intent.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
```

- [ ] **Step 4: Implémenter paymentsWebhook.js**

```javascript
// server/src/routes/paymentsWebhook.js
const Stripe = require('stripe');
const prisma = require('../db/client');

async function paymentsWebhook(req, res, next) {
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object;
      await prisma.order.updateMany({
        where: { stripePaymentId: intent.id },
        data: { paid: true },
      });
    }

    res.json({ received: true });
  } catch (err) {
    err.status = 400;
    next(err);
  }
}

module.exports = { paymentsWebhook };
```

- [ ] **Step 5: Réécrire app.js dans son intégralité avec le bon ordre de middlewares**

```javascript
// server/src/app.js
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const menuItemsRoutes = require('./routes/menuItems');
const ordersRoutes = require('./routes/orders');
const contactRoutes = require('./routes/contact');
const contactMessagesRoutes = require('./routes/contactMessages');
const employeesRoutes = require('./routes/employees');
const paymentsRoutes = require('./routes/payments');
const { paymentsWebhook } = require('./routes/paymentsWebhook');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(cookieParser());

  // Le webhook Stripe doit être déclaré avant express.json() : Stripe a besoin
  // du corps brut de la requête pour vérifier la signature.
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), paymentsWebhook);

  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/menu-items', menuItemsRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/contact-messages', contactMessagesRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/payments', paymentsRoutes);

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
```

- [ ] **Step 6: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/payments.test.js`
Expected: PASS (3 tests)

- [ ] **Step 7: Lancer toute la suite de tests pour vérifier qu'aucune régression n'a été introduite par la réécriture d'app.js**

Run: `cd server && npx jest`
Expected: PASS — tous les tests de toutes les tâches précédentes passent toujours

- [ ] **Step 8: Commit**

```bash
git add server/src/routes/payments.js server/src/routes/paymentsWebhook.js server/src/app.js server/tests/routes/payments.test.js
git commit -m "feat(server): intègre Stripe (création d'intention de paiement + webhook)"
```

---

### Task 14: Service du site statique et du dashboard par le serveur Express

**Files:**
- Modify: `server/src/app.js` — réécriture complète pour ajouter le service des fichiers statiques
- Test: `server/tests/static.test.js`

**Interfaces:**
- Produces: le serveur Express sert désormais aussi `index.html`, `menu.html`, etc. à la racine, les dossiers `css/`, `js/`, `images/` à leurs chemins habituels, et servira plus tard le contenu de `admin/` sous `/admin` (dossier créé en Phase C).

- [ ] **Step 1: Écrire le test qui doit échouer**

```javascript
// server/tests/static.test.js
const request = require('supertest');
const { createApp } = require('../src/app');

describe('Service des fichiers statiques', () => {
  it('sert index.html à la racine', async () => {
    const app = createApp();
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Pizzeria Bella Napoli');
  });

  it('sert menu.html', async () => {
    const app = createApp();
    const res = await request(app).get('/menu.html');
    expect(res.status).toBe(200);
  });

  it('sert css/style.css', async () => {
    const app = createApp();
    const res = await request(app).get('/css/style.css');
    expect(res.status).toBe(200);
  });

  it("ne sert jamais le fichier .env du serveur", async () => {
    const app = createApp();
    const res = await request(app).get('/.env');
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/static.test.js`
Expected: FAIL — 404 sur `/` et `/menu.html`

- [ ] **Step 3: Réécrire app.js avec le service des fichiers statiques**

```javascript
// server/src/app.js
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const menuItemsRoutes = require('./routes/menuItems');
const ordersRoutes = require('./routes/orders');
const contactRoutes = require('./routes/contact');
const contactMessagesRoutes = require('./routes/contactMessages');
const employeesRoutes = require('./routes/employees');
const paymentsRoutes = require('./routes/payments');
const { paymentsWebhook } = require('./routes/paymentsWebhook');
const { errorHandler } = require('./middleware/errorHandler');

const PROJECT_ROOT = path.join(__dirname, '..', '..');
const PUBLIC_PAGES = [
  'index.html',
  'menu.html',
  'commande.html',
  'paiement.html',
  'confirmation.html',
  'contact.html',
  'apropos.html',
];

function createApp() {
  const app = express();

  app.use(cookieParser());

  // Le webhook Stripe doit être déclaré avant express.json() : Stripe a besoin
  // du corps brut de la requête pour vérifier la signature.
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), paymentsWebhook);

  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/menu-items', menuItemsRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/contact-messages', contactMessagesRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/payments', paymentsRoutes);

  // Dossiers d'actifs statiques exposés explicitement (jamais la racine du
  // projet entière, pour ne pas exposer server/.env ou le code source serveur).
  app.use('/css', express.static(path.join(PROJECT_ROOT, 'css')));
  app.use('/js', express.static(path.join(PROJECT_ROOT, 'js')));
  app.use('/images', express.static(path.join(PROJECT_ROOT, 'images')));
  app.use('/admin', express.static(path.join(PROJECT_ROOT, 'admin')));

  PUBLIC_PAGES.forEach((page) => {
    app.get(`/${page}`, (req, res) => res.sendFile(path.join(PROJECT_ROOT, page)));
  });
  app.get('/', (req, res) => res.sendFile(path.join(PROJECT_ROOT, 'index.html')));

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
```

- [ ] **Step 4: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/static.test.js`
Expected: PASS (4 tests)

- [ ] **Step 5: Lancer toute la suite de tests pour vérifier qu'aucune régression n'a été introduite**

Run: `cd server && npx jest`
Expected: PASS — tous les tests passent

- [ ] **Step 6: Démarrer le serveur et vérifier manuellement**

Run: `cd server && npm start`
Expected: `Serveur démarré sur http://localhost:3000`. Ouvre `http://localhost:3000` dans un navigateur : le site s'affiche comme avant, mais servi par Express.

- [ ] **Step 7: Commit**

```bash
git add server/src/app.js server/tests/static.test.js
git commit -m "feat(server): sert le site statique et prépare le service du dashboard admin"
```

---

## Phase B : Connexion du site public au backend

> À partir d'ici, le serveur (`cd server && npm start`) doit être lancé en parallèle pendant le développement et les tests manuels du frontend. Ces tâches modifient des pages HTML/JS statiques sans logique testable unitairement de façon pertinente : chaque tâche se termine par une vérification manuelle précise dans le navigateur plutôt que par un test Jest.

### Task 15: Menu dynamique depuis l'API

**Files:**
- Modify: `js/script.js` — ajoute `loadMenu()` et `renderMenuItem()`, appelle `loadMenu()` sur `menu.html`
- Modify: `menu.html` — retire les cartes de pizza codées en dur, le conteneur est rempli par JS

**Interfaces:**
- Consumes: `GET /api/menu` (Task 7)

- [ ] **Step 1: Ajouter les fonctions de rendu du menu dans js/script.js**

Ajoute ce bloc dans `js/script.js`, juste après la section `// ===== MENU FILTERING =====` existante :

```javascript
// ===== MENU LOADING (depuis le backend) =====
async function loadMenu() {
  const container = document.getElementById('menu-items');
  if (!container) return;

  try {
    const res = await fetch('/api/menu');
    const items = await res.json();
    container.innerHTML = items.map(renderMenuItem).join('');
  } catch (err) {
    container.innerHTML = '<p>Impossible de charger le menu pour le moment. Réessayez plus tard.</p>';
  }
}

function renderMenuItem(item) {
  if (item.priceLarge) {
    return `
      <div class="pizza-card" data-category="${item.category}">
        <img src="${item.image}" alt="${item.name}">
        <div class="pizza-card-content">
          <h3>${item.name}</h3>
          <p>${item.description}</p>
          <select class="size-select" id="size-${item.id}-menu">
            <option value="${item.price}" data-size="Petite">Petite - ${item.price}€</option>
            <option value="${item.priceLarge}" data-size="Grande">Grande - ${item.priceLarge}€</option>
          </select>
          <button onclick="orderPizza('size-${item.id}-menu', '${item.name}', '${item.image}')" class="add-to-cart">Ajouter au panier</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="pizza-card" data-category="${item.category}">
      <img src="${item.image}" alt="${item.name}">
      <div class="pizza-card-content">
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <p class="price">${item.price}€</p>
        <button onclick="addToCart('${item.name}', ${item.price}, '${item.image}')" class="add-to-cart">Ajouter au panier</button>
      </div>
    </div>
  `;
}
```

- [ ] **Step 2: Appeler loadMenu() au chargement de la page menu**

Dans le `document.addEventListener('DOMContentLoaded', () => { ... })` existant de `js/script.js`, ajoute ce bloc juste avant le commentaire `// Initialize cart on commande and paiement pages` :

```javascript
    // Load menu items from the backend
    if (window.location.pathname.includes('menu.html')) {
        loadMenu();
    }

```

- [ ] **Step 3: Retirer les cartes codées en dur de menu.html**

Dans `menu.html`, remplace tout le contenu de `<div class="pizza-grid" id="menu-items">...</div>` (les 12 cartes de pizzas, pâtes, desserts et boissons) par :

```html
            <div class="pizza-grid" id="menu-items">
                <p>Chargement du menu...</p>
            </div>
```

- [ ] **Step 4: Vérification manuelle**

Run: `cd server && npm start` (laisse tourner), puis ouvre `http://localhost:3000/menu.html` dans un navigateur.
Expected: les 12 articles du seed (Task 3) s'affichent, les filtres « Pizzas / Pâtes / Desserts / Boissons » fonctionnent, et « Ajouter au panier » fonctionne comme avant (vérifiable sur `commande.html`).

- [ ] **Step 5: Commit**

```bash
git add js/script.js menu.html
git commit -m "feat(frontend): charge le menu dynamiquement depuis l'API"
```

---

### Task 16: Formulaire de contact connecté à l'API

**Files:**
- Modify: `js/script.js` — remplace le faux `alert()` par un vrai appel à `POST /api/contact`

**Interfaces:**
- Consumes: `POST /api/contact` (Task 11)

- [ ] **Step 1: Remplacer le gestionnaire du formulaire de contact**

Remplace dans `js/script.js` :

```javascript
// ===== CONTACT FORM =====
document.getElementById('contact-form')?.addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('contact-name').value;
    const email = document.getElementById('contact-email').value;
    const message = document.getElementById('contact-message').value;

    if (!name || !email || !message) {
        alert('Veuillez remplir tous les champs !');
        return;
    }

    alert('Message envoyé avec succès ! Nous vous répondrons dans les plus brefs délais.');
    this.reset();
});
```

par :

```javascript
// ===== CONTACT FORM =====
document.getElementById('contact-form')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('contact-name').value;
    const email = document.getElementById('contact-email').value;
    const message = document.getElementById('contact-message').value;

    if (!name || !email || !message) {
        alert('Veuillez remplir tous les champs !');
        return;
    }

    try {
        const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, message }),
        });

        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            alert(body.error || "Erreur lors de l'envoi du message.");
            return;
        }

        alert('Message envoyé avec succès ! Nous vous répondrons dans les plus brefs délais.');
        this.reset();
    } catch (err) {
        alert('Erreur réseau, veuillez réessayer.');
    }
});
```

- [ ] **Step 2: Vérification manuelle**

Run: `cd server && npm start`, ouvre `http://localhost:3000/contact.html`, remplis et envoie le formulaire.
Expected: l'alerte de succès s'affiche, et le message apparaît dans `npx prisma studio` (table `ContactMessage`, depuis `server/`).

- [ ] **Step 3: Commit**

```bash
git add js/script.js
git commit -m "feat(frontend): connecte le formulaire de contact à l'API"
```

---

### Task 17: Paiement Stripe réel sur paiement.html

**Files:**
- Modify: `server/src/routes/payments.js` — ajoute `GET /api/payments/config`
- Modify: `server/.env.example` — ajoute `STRIPE_PUBLISHABLE_KEY`
- Modify: `server/tests/routes/payments.test.js` — teste le nouvel endpoint
- Modify: `js/script.js` — retire l'ancienne fonction `placeOrder()` simulée
- Create: `js/paiement.js` — logique Stripe Elements + nouvelle `placeOrder()` réelle
- Modify: `paiement.html` — charge Stripe.js et `js/paiement.js`, remplace les champs de carte manuels par l'élément Stripe

**Interfaces:**
- Consumes: `POST /api/payments/create-intent`, `POST /api/orders` (Tasks 13, 9), variable globale `cart` définie dans `js/script.js`
- Produces: `GET /api/payments/config` → `{ publishableKey }` ; `placeOrder()` (global, appelée par le bouton « Valider la commande » dans `paiement.html`)

- [ ] **Step 1: Ajouter le test de l'endpoint de configuration**

Ajoute ce bloc à la fin de `server/tests/routes/payments.test.js` :

```javascript
describe('GET /api/payments/config', () => {
  it('renvoie la clé publique Stripe', async () => {
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_abc';
    const app = createApp();
    const res = await request(app).get('/api/payments/config');
    expect(res.status).toBe(200);
    expect(res.body.publishableKey).toBe('pk_test_abc');
  });
});
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/payments.test.js`
Expected: FAIL — 404 sur `/api/payments/config`

- [ ] **Step 3: Ajouter la route dans payments.js**

Ajoute ce bloc dans `server/src/routes/payments.js`, avant `module.exports = router;` :

```javascript
router.get('/config', (req, res) => {
  res.json({ publishableKey: process.env.STRIPE_PUBLISHABLE_KEY });
});
```

- [ ] **Step 4: Ajouter la variable d'environnement**

Ajoute cette ligne dans `server/.env.example` (et dans ton `server/.env` local avec ta vraie clé publique Stripe, récupérable sur le dashboard Stripe) :

```bash
STRIPE_PUBLISHABLE_KEY="pk_test_..."
```

- [ ] **Step 5: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/payments.test.js`
Expected: PASS (4 tests)

- [ ] **Step 6: Commit le backend**

```bash
git add server/src/routes/payments.js server/.env.example server/tests/routes/payments.test.js
git commit -m "feat(server): expose la clé publique Stripe au frontend"
```

- [ ] **Step 7: Retirer l'ancienne fonction placeOrder() de js/script.js**

Supprime ce bloc de `js/script.js` (il est remplacé par la version réelle dans `js/paiement.js`) :

```javascript
// ===== ORDER PLACEMENT =====
function placeOrder() {
    if (cart.length === 0) {
        alert('Votre panier est vide ! Ajoutez des articles avant de commander.');
        window.location.href = 'commande.html';
        return;
    }

    const name = document.getElementById('delivery-name').value;
    const address = document.getElementById('delivery-address').value;
    const phone = document.getElementById('delivery-phone').value;
    const paymentMethod = document.querySelector('input[name="payment-method"]:checked').value;

    if (!name || !address || !phone) {
        alert('Veuillez remplir tous les champs obligatoires !');
        return;
    }

    // Store order details for confirmation page (before clearing the cart)
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0) + 2;
    localStorage.setItem('order-total', total);
    localStorage.setItem('order-name', name);
    localStorage.setItem('order-address', address);
    localStorage.setItem('order-phone', phone);
    localStorage.setItem('order-payment', paymentMethod);

    // Simulate order placement
    localStorage.removeItem('cart');
    cart = [];

    // Redirect to confirmation
    window.location.href = 'confirmation.html';
}
```

- [ ] **Step 8: Créer js/paiement.js**

```javascript
// js/paiement.js
let stripe;
let cardElement;

async function initStripe() {
  const configRes = await fetch('/api/payments/config');
  const { publishableKey } = await configRes.json();
  stripe = Stripe(publishableKey);
  const elements = stripe.elements();
  cardElement = elements.create('card');
  cardElement.mount('#stripe-card-element');
  cardElement.on('change', (event) => {
    document.getElementById('stripe-card-errors').textContent = event.error ? event.error.message : '';
  });
}

function toggleCardForm() {
  const selected = document.querySelector('input[name="payment-method"]:checked').value;
  document.getElementById('card-form').style.display = selected === 'card' ? 'block' : 'none';
}

document.addEventListener('DOMContentLoaded', () => {
  if (!window.location.pathname.includes('paiement.html')) {
    return;
  }

  initStripe();
  toggleCardForm();
  document.querySelectorAll('input[name="payment-method"]').forEach((radio) => {
    radio.addEventListener('change', toggleCardForm);
  });
});

async function submitOrder(paymentMethod, name, address, phone, instructions, stripePaymentId) {
  const fullAddress = instructions ? `${address} — ${instructions}` : address;

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: name,
      address: fullAddress,
      phone,
      paymentMethod,
      stripePaymentId: stripePaymentId || null,
      items: cart,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Erreur lors de la création de la commande');
  }

  return res.json();
}

async function placeOrder() {
  if (cart.length === 0) {
    alert('Votre panier est vide ! Ajoutez des articles avant de commander.');
    window.location.href = 'commande.html';
    return;
  }

  const name = document.getElementById('delivery-name').value;
  const address = document.getElementById('delivery-address').value;
  const phone = document.getElementById('delivery-phone').value;
  const instructions = document.getElementById('delivery-instructions').value;
  const paymentMethod = document.querySelector('input[name="payment-method"]:checked').value;

  if (!name || !address || !phone) {
    alert('Veuillez remplir tous les champs obligatoires !');
    return;
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0) + 2;

  try {
    let stripePaymentId = null;

    if (paymentMethod === 'card') {
      const intentRes = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: total }),
      });
      const { clientSecret, paymentIntentId } = await intentRes.json();

      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: { card: cardElement, billing_details: { name } },
      });

      if (result.error) {
        document.getElementById('stripe-card-errors').textContent = result.error.message;
        return;
      }

      stripePaymentId = paymentIntentId;
    }

    const order = await submitOrder(paymentMethod, name, address, phone, instructions, stripePaymentId);

    localStorage.setItem('last-order-id', order.id);
    localStorage.setItem('last-order-total', order.total);
    localStorage.setItem('last-order-address', order.address);
    localStorage.setItem('last-order-phone', order.phone);

    localStorage.removeItem('cart');
    cart = [];

    window.location.href = 'confirmation.html';
  } catch (err) {
    alert(err.message || 'Une erreur est survenue, veuillez réessayer.');
  }
}
```

- [ ] **Step 9: Mettre à jour paiement.html**

Ajoute Stripe.js et `js/paiement.js` juste avant `<script src="js/script.js"></script>` :

```html
    <script src="https://js.stripe.com/v3/"></script>
    <script src="js/script.js"></script>
    <script src="js/paiement.js"></script>
```

Remplace le bloc des champs de carte manuels :

```html
                <div id="card-form" class="card-form">
                    <div class="form-group">
                        <label for="card-number">Numéro de carte</label>
                        <input type="text" id="card-number" placeholder="1234 5678 9012 3456" maxlength="19">
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label for="card-expiry">Date d'expiration</label>
                            <input type="text" id="card-expiry" placeholder="MM/AA" maxlength="5">
                        </div>
                        <div class="form-group">
                            <label for="card-cvv">CVV</label>
                            <input type="text" id="card-cvv" placeholder="123" maxlength="4">
                        </div>
                    </div>
                </div>
```

par :

```html
                <div id="card-form" class="card-form">
                    <div class="form-group">
                        <label>Informations de carte</label>
                        <div id="stripe-card-element"></div>
                        <div id="stripe-card-errors" class="form-error"></div>
                    </div>
                </div>
```

- [ ] **Step 10: Vérification manuelle avec le Stripe CLI**

Run (dans un terminal séparé, à laisser tourner) : `stripe listen --forward-to localhost:3000/api/payments/webhook`
Copie le `whsec_...` affiché dans `server/.env` (`STRIPE_WEBHOOK_SECRET`), puis redémarre `npm start`.

Dans le navigateur, ajoute un article au panier, va sur `paiement.html`, choisis « Carte bancaire », saisis la carte de test Stripe `4242 4242 4242 4242` avec une date future et un CVC quelconque, valide.
Expected : redirection vers `confirmation.html`, le terminal Stripe CLI affiche `payment_intent.succeeded`, et dans `npx prisma studio` la commande créée a `paid: true`.

- [ ] **Step 11: Commit le frontend**

```bash
git add js/script.js js/paiement.js paiement.html
git commit -m "feat(frontend): intègre le paiement par carte Stripe sur la page paiement"
```

---

### Task 18: Page de confirmation avec les vraies données de commande

**Files:**
- Modify: `js/script.js` — lit les clés `last-order-*` posées par `js/paiement.js` au lieu de simuler une commande
- Modify: `confirmation.html` — retire la mention d'un email de confirmation jamais envoyé (aucune adresse email n'est collectée à la commande)

**Interfaces:**
- Consumes: `localStorage` clés `last-order-id`, `last-order-total`, `last-order-address`, `last-order-phone` (posées par `js/paiement.js`, Task 17)

- [ ] **Step 1: Remplacer la logique de la page de confirmation dans js/script.js**

Remplace dans `js/script.js` :

```javascript
    // Load order details if on confirmation page
    if (window.location.pathname.includes('confirmation.html')) {
        const orderId = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
        document.getElementById('order-id').textContent = orderId;

        const name = localStorage.getItem('order-name') || 'Non spécifié';
        const address = localStorage.getItem('order-address') || 'Non spécifié';
        const phone = localStorage.getItem('order-phone') || 'Non spécifié';
        const payment = localStorage.getItem('order-payment') || 'Non spécifié';

        document.getElementById('order-address').textContent = `${address} (${phone})`;
        document.getElementById('order-email').textContent = 'votre@email.com'; // In a real app, get from form

        const total = localStorage.getItem('order-total') || '0';
        document.getElementById('order-total').textContent = `${total}€`;
    }
```

par :

```javascript
    // Load order details if on confirmation page
    if (window.location.pathname.includes('confirmation.html')) {
        const orderId = localStorage.getItem('last-order-id') || 'inconnue';
        const total = localStorage.getItem('last-order-total') || '0';
        const address = localStorage.getItem('last-order-address') || 'Non spécifiée';
        const phone = localStorage.getItem('last-order-phone') || 'Non spécifié';

        document.getElementById('order-id').textContent = orderId;
        document.getElementById('order-address').textContent = `${address} (${phone})`;
        document.getElementById('order-total').textContent = `${total}€`;

        localStorage.removeItem('last-order-id');
        localStorage.removeItem('last-order-total');
        localStorage.removeItem('last-order-address');
        localStorage.removeItem('last-order-phone');
    }
```

- [ ] **Step 2: Retirer la mention d'email de confirmation dans confirmation.html**

Supprime cette ligne de `confirmation.html` (aucune adresse email n'est collectée nulle part dans le formulaire de commande, donc cette promesse était fausse même dans la version simulée) :

```html
            <p>Un email de confirmation vous a été envoyé à : <span id="order-email"></span></p>
```

- [ ] **Step 3: Vérification manuelle du parcours complet**

Run: `cd server && npm start`, puis dans le navigateur : ajoute un article au panier → `commande.html` → `paiement.html` → choisis « Paiement à la livraison » → valide.
Expected : redirection vers `confirmation.html` affichant le vrai numéro de commande (l'`id` retourné par l'API), le bon total et la bonne adresse — et la commande est visible dans `npx prisma studio` avec `status: en_attente` et `paymentMethod: cash`.

- [ ] **Step 4: Commit**

```bash
git add js/script.js confirmation.html
git commit -m "feat(frontend): affiche les vraies données de commande sur la page de confirmation"
```

---

## Phase C : Dashboard admin

> Toutes les pages du dashboard (sauf `login.html`) chargent `admin.js`, qui redirige automatiquement vers `login.html` si l'API renvoie 401 — la protection réelle des données est assurée par le serveur (Tasks 5, 8, 10-12), ces pages statiques ne sont qu'une interface.

### Task 19: Page de connexion et fondations du dashboard

**Files:**
- Create: `admin/admin.css`
- Create: `admin/admin.js`
- Create: `admin/login.html`

**Interfaces:**
- Consumes: `POST /api/auth/login`, `POST /api/auth/logout` (Task 6)
- Produces: `apiFetch(url, options) -> Promise<any>` (gestion JSON + redirection 401), `logout()`, `hideOwnerOnlyNav()` — utilisés par toutes les pages des Tasks 20-23. Convention : tout lien de nav réservé au rôle `owner` porte l'attribut `data-owner-only`.

- [ ] **Step 1: Créer admin/admin.css**

```css
/* admin/admin.css */
.admin-login-container {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background-color: var(--gray);
}

.admin-login-form {
    background: var(--white);
    padding: 2.5rem;
    border-radius: 8px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
    width: 100%;
    max-width: 360px;
}

.form-error {
    color: var(--red);
    margin-bottom: 1rem;
    min-height: 1.2em;
}

.admin-layout {
    display: flex;
    min-height: 100vh;
}

.admin-sidebar {
    width: 220px;
    background-color: var(--black);
    color: var(--white);
    padding: 1.5rem 1rem;
}

.admin-sidebar a {
    display: block;
    padding: 0.6rem 0.8rem;
    border-radius: 4px;
    color: var(--white);
    margin-bottom: 0.3rem;
}

.admin-sidebar a.active,
.admin-sidebar a:hover {
    background-color: var(--red);
}

.admin-content {
    flex: 1;
    padding: 2rem;
    background-color: var(--gray);
}

.admin-table {
    width: 100%;
    border-collapse: collapse;
    background: var(--white);
    border-radius: 6px;
    overflow: hidden;
}

.admin-table th,
.admin-table td {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--dark-gray);
    text-align: left;
}

.status-badge {
    padding: 0.25rem 0.6rem;
    border-radius: 4px;
    font-size: 0.85rem;
    color: var(--white);
    background-color: var(--text-gray);
}

.status-badge.en_attente { background-color: var(--text-gray); }
.status-badge.en_preparation { background-color: #DD6B20; }
.status-badge.livree { background-color: var(--green); }
.status-badge.annulee { background-color: var(--red); }
```

- [ ] **Step 2: Créer admin/admin.js**

```javascript
// admin/admin.js
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });

  if (res.status === 401) {
    window.location.href = 'login.html';
    throw new Error('Non authentifié');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Erreur serveur');
  }

  return res.status === 204 ? null : res.json();
}

function hideOwnerOnlyNav() {
  if (localStorage.getItem('admin-role') !== 'owner') {
    document.querySelectorAll('[data-owner-only]').forEach((el) => el.remove());
  }
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  localStorage.removeItem('admin-role');
  localStorage.removeItem('admin-name');
  window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', () => {
  hideOwnerOnlyNav();
  const nameEl = document.getElementById('admin-user-name');
  if (nameEl) {
    nameEl.textContent = localStorage.getItem('admin-name') || '';
  }
});
```

- [ ] **Step 3: Créer admin/login.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Connexion - Dashboard Pizzeria Bella Napoli</title>
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <main class="admin-login-container">
        <form id="login-form" class="admin-login-form">
            <h1>Connexion au dashboard</h1>
            <div class="form-group">
                <label for="login-email">Email</label>
                <input type="email" id="login-email" required>
            </div>
            <div class="form-group">
                <label for="login-password">Mot de passe</label>
                <input type="password" id="login-password" required>
            </div>
            <p id="login-error" class="form-error"></p>
            <button type="submit" class="btn btn-primary">Se connecter</button>
        </form>
    </main>
    <script>
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            const errorEl = document.getElementById('login-error');
            errorEl.textContent = '';

            try {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password }),
                });

                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    errorEl.textContent = body.error || 'Erreur de connexion';
                    return;
                }

                const user = await res.json();
                localStorage.setItem('admin-role', user.role);
                localStorage.setItem('admin-name', user.name);
                window.location.href = 'dashboard.html';
            } catch (err) {
                errorEl.textContent = 'Erreur réseau, vérifie que le serveur est lancé.';
            }
        });
    </script>
</body>
</html>
```

- [ ] **Step 4: Vérification manuelle**

Run: `cd server && npm start`, ouvre `http://localhost:3000/admin/login.html`.
Expected : le formulaire s'affiche. Connecte-toi avec `proprietaire@bellanapoli.fr` / `ChangeMoi123!` (Task 3) — comme `dashboard.html` n'existe pas encore, le navigateur affichera une erreur 404 après la redirection, ce qui est attendu à ce stade (la page est créée à la Task 20). Une mauvaise combinaison email/mot de passe doit afficher le message d'erreur sans rediriger.

- [ ] **Step 5: Commit**

```bash
git add admin/admin.css admin/admin.js admin/login.html
git commit -m "feat(admin): ajoute la page de connexion et les fondations du dashboard"
```

---

### Task 20: Liste des commandes et changement de statut

**Files:**
- Create: `admin/dashboard.html`
- Create: `admin/dashboard.js`

**Interfaces:**
- Consumes: `apiFetch` (Task 19), `GET /api/orders`, `PATCH /api/orders/:id/status` (Task 10)

- [ ] **Step 1: Créer admin/dashboard.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Commandes - Dashboard Pizzeria Bella Napoli</title>
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <div class="admin-layout">
        <nav class="admin-sidebar">
            <p id="admin-user-name"></p>
            <a href="dashboard.html" class="active">Commandes</a>
            <a href="menu-admin.html" data-owner-only>Menu</a>
            <a href="messages.html" data-owner-only>Messages</a>
            <a href="employees.html" data-owner-only>Employés</a>
            <a href="#" onclick="logout()">Déconnexion</a>
        </nav>
        <main class="admin-content">
            <h1>Commandes</h1>
            <table class="admin-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Client</th>
                        <th>Adresse</th>
                        <th>Téléphone</th>
                        <th>Paiement</th>
                        <th>Total</th>
                        <th>Statut</th>
                        <th>Changer le statut</th>
                    </tr>
                </thead>
                <tbody id="orders-list"></tbody>
            </table>
        </main>
    </div>
    <script src="admin.js"></script>
    <script src="dashboard.js"></script>
</body>
</html>
```

- [ ] **Step 2: Créer admin/dashboard.js**

```javascript
// admin/dashboard.js
const STATUS_LABELS = {
  en_attente: 'En attente',
  en_preparation: 'En préparation',
  livree: 'Livrée',
  annulee: 'Annulée',
};

function renderOrderRow(order) {
  const statusOptions = Object.keys(STATUS_LABELS)
    .map((status) => `<option value="${status}" ${status === order.status ? 'selected' : ''}>${STATUS_LABELS[status]}</option>`)
    .join('');

  const paymentLabel = order.paymentMethod === 'card'
    ? (order.paid ? 'Carte (payée)' : 'Carte (en attente)')
    : 'Livraison';

  return `
    <tr>
      <td>#${order.id}</td>
      <td>${order.customerName}</td>
      <td>${order.address}</td>
      <td>${order.phone}</td>
      <td>${paymentLabel}</td>
      <td>${order.total}€</td>
      <td><span class="status-badge ${order.status}">${STATUS_LABELS[order.status]}</span></td>
      <td>
        <select onchange="updateOrderStatus(${order.id}, this.value)">
          ${statusOptions}
        </select>
      </td>
    </tr>
  `;
}

async function loadOrders() {
  const orders = await apiFetch('/api/orders');
  document.getElementById('orders-list').innerHTML = orders.map(renderOrderRow).join('');
}

async function updateOrderStatus(id, status) {
  await apiFetch(`/api/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  loadOrders();
}

document.addEventListener('DOMContentLoaded', loadOrders);
```

- [ ] **Step 3: Vérification manuelle**

Run: `cd server && npm start`, connecte-toi sur `http://localhost:3000/admin/login.html` avec le compte propriétaire (Task 3).
Expected : redirection vers `dashboard.html`, qui affiche les commandes passées lors des tests manuels précédents (Tasks 17-18). Change le statut d'une commande dans la liste déroulante : le badge de statut se met à jour immédiatement, et `npx prisma studio` confirme le changement en base.

- [ ] **Step 4: Vérification du rôle employé**

Crée un employé temporaire directement en base via `npx prisma studio` (table `User`, avec un mot de passe que tu hashes au préalable via `node -e "require('bcrypt').hash('test1234', 10).then(console.log)"` dans `server/`), connecte-toi avec ce compte.
Expected : le dashboard affiche les commandes et permet de changer leur statut, mais les liens « Menu », « Messages » et « Employés » sont absents du menu (grâce à `data-owner-only`).

- [ ] **Step 5: Commit**

```bash
git add admin/dashboard.html admin/dashboard.js
git commit -m "feat(admin): ajoute la liste des commandes et le changement de statut"
```

---

### Task 21: Gestion du menu (CRUD complet côté dashboard)

**Files:**
- Modify: `server/src/routes/menuItems.js` — ajoute `GET /` (liste complète, y compris indisponibles — `/api/menu` filtre les indisponibles et ne convient pas à la vue admin)
- Modify: `server/tests/routes/menuItems.test.js` — teste le nouvel endpoint
- Create: `admin/menu-admin.html`
- Create: `admin/menu-admin.js`

**Interfaces:**
- Consumes: `apiFetch` (Task 19)
- Produces: `GET /api/menu-items` → tous les articles (owner uniquement), y compris ceux avec `available: false`.

- [ ] **Step 1: Ajouter le test qui doit échouer**

Ajoute ce bloc dans `server/tests/routes/menuItems.test.js`, dans le même `describe` :

```javascript
  it('renvoie aussi les articles indisponibles pour le propriétaire', async () => {
    const app = createApp();
    const itemRes = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${ownerToken}`)
      .send({ name: 'Article Indisponible Test', description: 'd', category: 'pizza', price: 9, image: 'images/test3.jpg', available: false });

    const listRes = await request(app).get('/api/menu-items').set('Cookie', `token=${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((item) => item.id === itemRes.body.id && item.available === false)).toBe(true);

    await prisma.menuItem.delete({ where: { id: itemRes.body.id } });
  });
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `cd server && npx jest tests/routes/menuItems.test.js`
Expected: FAIL — `GET /api/menu-items` renvoie 404

- [ ] **Step 3: Ajouter la route dans menuItems.js**

Ajoute ce bloc dans `server/src/routes/menuItems.js`, juste après `router.use(requireAuth, requireRole('owner'));` :

```javascript
router.get('/', async (req, res, next) => {
  try {
    const items = await prisma.menuItem.findMany({ orderBy: { id: 'asc' } });
    res.json(items);
  } catch (err) {
    next(err);
  }
});
```

- [ ] **Step 4: Lancer le test pour vérifier qu'il passe**

Run: `cd server && npx jest tests/routes/menuItems.test.js`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit le backend**

```bash
git add server/src/routes/menuItems.js server/tests/routes/menuItems.test.js
git commit -m "feat(server): ajoute la liste complète du menu pour le dashboard"
```

- [ ] **Step 6: Créer admin/menu-admin.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Menu - Dashboard Pizzeria Bella Napoli</title>
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <div class="admin-layout">
        <nav class="admin-sidebar">
            <p id="admin-user-name"></p>
            <a href="dashboard.html">Commandes</a>
            <a href="menu-admin.html" class="active" data-owner-only>Menu</a>
            <a href="messages.html" data-owner-only>Messages</a>
            <a href="employees.html" data-owner-only>Employés</a>
            <a href="#" onclick="logout()">Déconnexion</a>
        </nav>
        <main class="admin-content">
            <h1>Menu</h1>

            <form id="menu-item-form">
                <div class="form-row">
                    <div class="form-group">
                        <label for="item-name">Nom</label>
                        <input type="text" id="item-name" required>
                    </div>
                    <div class="form-group">
                        <label for="item-category">Catégorie</label>
                        <select id="item-category">
                            <option value="pizza">Pizza</option>
                            <option value="pasta">Pâtes</option>
                            <option value="dessert">Dessert</option>
                            <option value="drink">Boisson</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label for="item-description">Description</label>
                    <input type="text" id="item-description" required>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="item-price">Prix (€)</label>
                        <input type="number" id="item-price" step="0.5" required>
                    </div>
                    <div class="form-group">
                        <label for="item-price-large">Prix Grande (optionnel)</label>
                        <input type="number" id="item-price-large" step="0.5">
                    </div>
                </div>
                <div class="form-group">
                    <label for="item-image">Chemin de l'image</label>
                    <input type="text" id="item-image" placeholder="images/pizzas/exemple.jpg" required>
                </div>
                <button type="submit" class="btn btn-primary">Ajouter au menu</button>
            </form>

            <table class="admin-table">
                <thead>
                    <tr>
                        <th>Nom</th>
                        <th>Catégorie</th>
                        <th>Prix</th>
                        <th>Disponible</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody id="menu-items-list"></tbody>
            </table>
        </main>
    </div>
    <script src="admin.js"></script>
    <script src="menu-admin.js"></script>
</body>
</html>
```

- [ ] **Step 7: Créer admin/menu-admin.js**

```javascript
// admin/menu-admin.js
function renderMenuItemRow(item) {
  const priceLabel = item.priceLarge ? `${item.price}€ / ${item.priceLarge}€` : `${item.price}€`;

  return `
    <tr>
      <td>${item.name}</td>
      <td>${item.category}</td>
      <td>${priceLabel}</td>
      <td><input type="checkbox" ${item.available ? 'checked' : ''} onchange="toggleAvailability(${item.id}, this.checked)"></td>
      <td><button onclick="deleteMenuItem(${item.id})" class="btn">Supprimer</button></td>
    </tr>
  `;
}

async function loadMenuItems() {
  const items = await apiFetch('/api/menu-items');
  document.getElementById('menu-items-list').innerHTML = items.map(renderMenuItemRow).join('');
}

async function toggleAvailability(id, available) {
  await apiFetch(`/api/menu-items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ available }),
  });
  loadMenuItems();
}

async function deleteMenuItem(id) {
  if (!confirm('Supprimer cet article du menu ?')) return;
  await apiFetch(`/api/menu-items/${id}`, { method: 'DELETE' });
  loadMenuItems();
}

document.getElementById('menu-item-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const priceLarge = document.getElementById('item-price-large').value;

  await apiFetch('/api/menu-items', {
    method: 'POST',
    body: JSON.stringify({
      name: document.getElementById('item-name').value,
      category: document.getElementById('item-category').value,
      description: document.getElementById('item-description').value,
      price: Number(document.getElementById('item-price').value),
      priceLarge: priceLarge ? Number(priceLarge) : null,
      image: document.getElementById('item-image').value,
    }),
  });

  e.target.reset();
  loadMenuItems();
});

document.addEventListener('DOMContentLoaded', loadMenuItems);
```

- [ ] **Step 8: Vérification manuelle**

Connecte-toi au dashboard avec le compte propriétaire, ouvre « Menu ».
Expected : les 12 articles du seed s'affichent. Ajoute un nouvel article, décoche « Disponible » sur un article existant et vérifie qu'il disparaît bien de `menu.html` (Task 15) tout en restant visible (décoché) dans le dashboard. Supprime l'article de test ajouté.

- [ ] **Step 9: Commit le frontend**

```bash
git add admin/menu-admin.html admin/menu-admin.js
git commit -m "feat(admin): ajoute la gestion complète du menu (CRUD)"
```

---

### Task 22: Messages de contact dans le dashboard

**Files:**
- Modify: `admin/admin.css` — ajoute le style des lignes non lues
- Create: `admin/messages.html`
- Create: `admin/messages.js`

**Interfaces:**
- Consumes: `apiFetch` (Task 19), `GET /api/contact-messages`, `PATCH /api/contact-messages/:id` (Task 11)

- [ ] **Step 1: Ajouter le style des messages non lus**

Ajoute à la fin de `admin/admin.css` :

```css
.unread {
    font-weight: 700;
}
```

- [ ] **Step 2: Créer admin/messages.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Messages - Dashboard Pizzeria Bella Napoli</title>
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <div class="admin-layout">
        <nav class="admin-sidebar">
            <p id="admin-user-name"></p>
            <a href="dashboard.html">Commandes</a>
            <a href="menu-admin.html" data-owner-only>Menu</a>
            <a href="messages.html" class="active" data-owner-only>Messages</a>
            <a href="employees.html" data-owner-only>Employés</a>
            <a href="#" onclick="logout()">Déconnexion</a>
        </nav>
        <main class="admin-content">
            <h1>Messages de contact</h1>
            <table class="admin-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Nom</th>
                        <th>Email</th>
                        <th>Message</th>
                        <th>Lu</th>
                    </tr>
                </thead>
                <tbody id="messages-list"></tbody>
            </table>
        </main>
    </div>
    <script src="admin.js"></script>
    <script src="messages.js"></script>
</body>
</html>
```

- [ ] **Step 3: Créer admin/messages.js**

```javascript
// admin/messages.js
function renderMessageRow(message) {
  const date = new Date(message.createdAt).toLocaleString('fr-FR');

  return `
    <tr class="${message.read ? '' : 'unread'}">
      <td>${date}</td>
      <td>${message.name}</td>
      <td>${message.email}</td>
      <td>${message.message}</td>
      <td>${message.read ? 'Oui' : `<button onclick="markAsRead(${message.id})" class="btn">Marquer comme lu</button>`}</td>
    </tr>
  `;
}

async function loadMessages() {
  const messages = await apiFetch('/api/contact-messages');
  document.getElementById('messages-list').innerHTML = messages.map(renderMessageRow).join('');
}

async function markAsRead(id) {
  await apiFetch(`/api/contact-messages/${id}`, { method: 'PATCH' });
  loadMessages();
}

document.addEventListener('DOMContentLoaded', loadMessages);
```

- [ ] **Step 4: Vérification manuelle**

Connecte-toi au dashboard avec le compte propriétaire, ouvre « Messages ».
Expected : le message envoyé à la Task 16 s'affiche en gras (non lu). Clique « Marquer comme lu » : la ligne repasse en texte normal et le bouton disparaît. Rafraîchis la page pour confirmer que c'est persisté en base.

- [ ] **Step 5: Commit**

```bash
git add admin/admin.css admin/messages.html admin/messages.js
git commit -m "feat(admin): ajoute la consultation des messages de contact"
```

---

### Task 23: Gestion des comptes employés dans le dashboard

**Files:**
- Create: `admin/employees.html`
- Create: `admin/employees.js`

**Interfaces:**
- Consumes: `apiFetch` (Task 19), `GET /api/employees`, `POST /api/employees`, `DELETE /api/employees/:id` (Task 12)

- [ ] **Step 1: Créer admin/employees.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Employés - Dashboard Pizzeria Bella Napoli</title>
    <link rel="stylesheet" href="../css/style.css">
    <link rel="stylesheet" href="admin.css">
</head>
<body>
    <div class="admin-layout">
        <nav class="admin-sidebar">
            <p id="admin-user-name"></p>
            <a href="dashboard.html">Commandes</a>
            <a href="menu-admin.html" data-owner-only>Menu</a>
            <a href="messages.html" data-owner-only>Messages</a>
            <a href="employees.html" class="active" data-owner-only>Employés</a>
            <a href="#" onclick="logout()">Déconnexion</a>
        </nav>
        <main class="admin-content">
            <h1>Comptes employés</h1>

            <form id="employee-form">
                <div class="form-row">
                    <div class="form-group">
                        <label for="employee-name">Nom</label>
                        <input type="text" id="employee-name" required>
                    </div>
                    <div class="form-group">
                        <label for="employee-email">Email</label>
                        <input type="email" id="employee-email" required>
                    </div>
                </div>
                <div class="form-group">
                    <label for="employee-password">Mot de passe initial</label>
                    <input type="password" id="employee-password" minlength="8" required>
                </div>
                <button type="submit" class="btn btn-primary">Créer le compte</button>
            </form>

            <table class="admin-table">
                <thead>
                    <tr>
                        <th>Nom</th>
                        <th>Email</th>
                        <th>Créé le</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody id="employees-list"></tbody>
            </table>
        </main>
    </div>
    <script src="admin.js"></script>
    <script src="employees.js"></script>
</body>
</html>
```

- [ ] **Step 2: Créer admin/employees.js**

```javascript
// admin/employees.js
function renderEmployeeRow(employee) {
  const date = new Date(employee.createdAt).toLocaleDateString('fr-FR');

  return `
    <tr>
      <td>${employee.name}</td>
      <td>${employee.email}</td>
      <td>${date}</td>
      <td><button onclick="deleteEmployee(${employee.id})" class="btn">Supprimer</button></td>
    </tr>
  `;
}

async function loadEmployees() {
  const employees = await apiFetch('/api/employees');
  document.getElementById('employees-list').innerHTML = employees.map(renderEmployeeRow).join('');
}

async function deleteEmployee(id) {
  if (!confirm('Supprimer ce compte employé ?')) return;
  await apiFetch(`/api/employees/${id}`, { method: 'DELETE' });
  loadEmployees();
}

document.getElementById('employee-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  await apiFetch('/api/employees', {
    method: 'POST',
    body: JSON.stringify({
      name: document.getElementById('employee-name').value,
      email: document.getElementById('employee-email').value,
      password: document.getElementById('employee-password').value,
    }),
  });

  e.target.reset();
  loadEmployees();
});

document.addEventListener('DOMContentLoaded', loadEmployees);
```

- [ ] **Step 3: Vérification manuelle de bout en bout**

Connecté en propriétaire sur `employees.html`, crée un compte employé de test. Déconnecte-toi (« Déconnexion »), reconnecte-toi avec ce compte employé sur `login.html`.
Expected : le dashboard s'ouvre sur les commandes, sans les liens Menu/Messages/Employés. Tente d'accéder directement à `http://localhost:3000/admin/employees.html` en étant connecté en employé : la page se charge (fichier statique public) mais `loadEmployees()` échoue avec une 403, ce qui est attendu — la donnée reste protégée même si la page shell est accessible.

Reconnecte-toi en propriétaire et supprime le compte employé de test créé.

- [ ] **Step 4: Commit**

```bash
git add admin/employees.html admin/employees.js
git commit -m "feat(admin): ajoute la gestion des comptes employés"
```

---

## Self-Review

- **Couverture du spec** : stack (Task 1-2), modèle de données (Task 2, avec corrections `priceLarge` et `paid` documentées dans les contraintes globales), toutes les routes API listées dans le design (Tasks 6-13), sécurité — bcrypt/JWT/rôles/rate limit/validation/erreurs centralisées (Tasks 4-6, partout), tests ciblés Jest+Supertest sur les parties critiques (toutes les tasks backend), connexion du frontend existant (Tasks 15-18), dashboard avec rôles owner/employee (Tasks 19-23).
- **Incohérence corrigée** : le design initial mélangeait le statut de paiement dans le même champ que le statut de préparation ; le plan sépare `status` (préparation) et `paid` (paiement), documenté dans les Contraintes Globales et reflété dans le schéma (Task 2) et le webhook Stripe (Task 13).
- **Lacune corrigée** : le design ne prévoyait pas les tailles de pizza (Petite/Grande) déjà présentes sur le site actuel ; `priceLarge` (nullable) les préserve sans casser les articles à prix unique.
- **Aucun placeholder** : chaque étape contient du code complet et exécutable, aucun "TODO" ni "à compléter plus tard".

