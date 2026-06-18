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

module.exports = router;
