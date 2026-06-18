jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    paymentIntents: {
      create: jest.fn().mockResolvedValue({ id: 'pi_test_123', client_secret: 'secret_test_123' }),
    },
    webhooks: {
      constructEvent: jest.fn((body) => JSON.parse(body)),
    },
  }));
});

const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('POST /api/payments/create-intent', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('refuse sans montant', async () => {
    const app = createApp();
    const res = await request(app).post('/api/payments/create-intent').send({});
    expect(res.status).toBe(400);
  });

  it('crée une intention de paiement', async () => {
    const app = createApp();
    const res = await request(app).post('/api/payments/create-intent').send({ amount: 26 });
    expect(res.status).toBe(200);
    expect(res.body.clientSecret).toBe('secret_test_123');
    expect(res.body.paymentIntentId).toBe('pi_test_123');
  });
});

describe('POST /api/payments/webhook', () => {
  let orderId;

  beforeAll(async () => {
    const order = await prisma.order.create({
      data: {
        customerName: 'Webhook Test',
        address: '3 rue Test',
        phone: '0600000002',
        paymentMethod: 'card',
        total: 20,
        stripePaymentId: 'pi_test_123',
        items: { create: [{ name: 'Tiramisu', quantity: 1, unitPrice: 6 }] },
      },
    });
    orderId = order.id;
  });

  afterAll(async () => {
    await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
  });

  it('marque la commande comme payée à la réception de payment_intent.succeeded', async () => {
    const app = createApp();
    const payload = JSON.stringify({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_test_123' } },
    });
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'fake-signature')
      .send(payload);
    expect(res.status).toBe(200);

    const updated = await prisma.order.findUnique({ where: { id: orderId } });
    expect(updated.paid).toBe(true);
  });
});

describe('GET /api/payments/config', () => {
  it('renvoie la clé publique Stripe', async () => {
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_abc';
    const app = createApp();
    const res = await request(app).get('/api/payments/config');
    expect(res.status).toBe(200);
    expect(res.body.publishableKey).toBe('pk_test_abc');
  });
});
