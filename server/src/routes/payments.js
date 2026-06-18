const express = require('express');
const Stripe = require('stripe');
const { requireFields } = require('../utils/validate');

const router = express.Router();

router.post('/create-intent', async (req, res, next) => {
  try {
    requireFields(req.body, ['amount']);
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(req.body.amount * 100),
      currency: 'eur',
    });
    res.json({ clientSecret: intent.client_secret, paymentIntentId: intent.id });
  } catch (err) {
    next(err);
  }
});

router.get('/config', (req, res) => {
  res.json({ publishableKey: process.env.STRIPE_PUBLISHABLE_KEY });
});

module.exports = router;
