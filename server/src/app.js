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
