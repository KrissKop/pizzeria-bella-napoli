const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('POST /api/orders', () => {
  let createdId;

  afterAll(async () => {
    if (createdId) {
      await prisma.order.delete({ where: { id: createdId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('refuse un panier vide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/orders').send({
      customerName: 'Jean Dupont',
      address: '1 rue Test',
      phone: '0600000000',
      paymentMethod: 'cash',
      items: [],
    });
    expect(res.status).toBe(400);
  });

  it('crée une commande et calcule le total avec les frais de livraison', async () => {
    const app = createApp();
    const res = await request(app).post('/api/orders').send({
      customerName: 'Jean Dupont',
      address: '1 rue Test',
      phone: '0600000000',
      paymentMethod: 'cash',
      items: [{ name: 'Margherita (Petite)', price: 12, quantity: 2 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(26);
    expect(res.body.status).toBe('en_attente');
    expect(res.body.items).toHaveLength(1);
    createdId = res.body.id;
  });
});

describe('GET /api/orders et PATCH /api/orders/:id/status', () => {
  const ownerToken = signToken({ id: 997, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 996, role: 'employee', name: 'Employee Test' });
  let orderId;

  beforeAll(async () => {
    const order = await prisma.order.create({
      data: {
        customerName: 'Marie Test',
        address: '2 rue Test',
        phone: '0600000001',
        paymentMethod: 'cash',
        total: 14,
        items: { create: [{ name: 'Soda', quantity: 1, unitPrice: 3 }] },
      },
    });
    orderId = order.id;
  });

  afterAll(async () => {
    await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
  });

  it('refuse la liste des commandes sans connexion (401)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(401);
  });

  it('renvoie les commandes pour un employé connecté', async () => {
    const app = createApp();
    const res = await request(app).get('/api/orders').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((o) => o.id === orderId)).toBe(true);
  });

  it('permet à un employé de changer le statut', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Cookie', `token=${employeeToken}`)
      .send({ status: 'en_preparation' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('en_preparation');
  });

  it('refuse un statut invalide', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Cookie', `token=${ownerToken}`)
      .send({ status: 'pas-un-statut' });
    expect(res.status).toBe(400);
  });
});
