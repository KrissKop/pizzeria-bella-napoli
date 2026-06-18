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
