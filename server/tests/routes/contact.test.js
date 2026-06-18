const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('POST /api/contact', () => {
  let createdId;

  afterAll(async () => {
    if (createdId) await prisma.contactMessage.delete({ where: { id: createdId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('refuse un email invalide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({ name: 'Jean', email: 'pas-un-email', message: 'Bonjour' });
    expect(res.status).toBe(400);
  });

  it('enregistre un message valide', async () => {
    const app = createApp();
    const res = await request(app).post('/api/contact').send({ name: 'Jean', email: 'jean@test.fr', message: 'Bonjour' });
    expect(res.status).toBe(201);
    expect(res.body.read).toBe(false);
    createdId = res.body.id;
  });
});
