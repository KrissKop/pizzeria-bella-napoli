const express = require('express');
const prisma = require('../db/client');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { requireFields } = require('../utils/validate');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', async (req, res, next) => {
  try {
    const items = await prisma.menuItem.findMany({ orderBy: { id: 'asc' } });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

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
