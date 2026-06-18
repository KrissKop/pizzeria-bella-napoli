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
