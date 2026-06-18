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
