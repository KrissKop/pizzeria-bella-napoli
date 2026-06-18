const Stripe = require('stripe');
const prisma = require('../db/client');

async function paymentsWebhook(req, res, next) {
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object;
      await prisma.order.updateMany({
        where: { stripePaymentId: intent.id },
        data: { paid: true },
      });
    }

    res.json({ received: true });
  } catch (err) {
    err.status = 400;
    next(err);
  }
}

module.exports = { paymentsWebhook };
