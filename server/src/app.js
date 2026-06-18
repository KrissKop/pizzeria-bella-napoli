const express = require('express');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const menuItemsRoutes = require('./routes/menuItems');
const ordersRoutes = require('./routes/orders');
const contactRoutes = require('./routes/contact');
const contactMessagesRoutes = require('./routes/contactMessages');
const employeesRoutes = require('./routes/employees');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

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

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
