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
