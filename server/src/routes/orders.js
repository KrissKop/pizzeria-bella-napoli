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
