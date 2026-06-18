const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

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
