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
