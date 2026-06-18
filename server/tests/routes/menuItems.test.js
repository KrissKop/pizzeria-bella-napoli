const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/menu-items', () => {
  const ownerToken = signToken({ id: 999, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 998, role: 'employee', name: 'Employee Test' });
  let createdId;

  afterAll(async () => {
    if (createdId) {
      await prisma.menuItem.delete({ where: { id: createdId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('refuse la création à un employé (403)', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${employeeToken}`)
      .send({ name: 'Article Test Refuse', description: 'd', category: 'pizza', price: 9, image: 'images/test2.jpg' });
    expect(res.status).toBe(403);
  });

  it('permet à un propriétaire de créer un article', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${ownerToken}`)
      .send({ name: 'Article Test Owner', description: 'd', category: 'pizza', price: 9, image: 'images/test2.jpg' });
    expect(res.status).toBe(201);
    createdId = res.body.id;
  });

  it('permet à un propriétaire de modifier le prix', async () => {
    const app = createApp();
    const res = await request(app)
      .patch(`/api/menu-items/${createdId}`)
      .set('Cookie', `token=${ownerToken}`)
      .send({ price: 11 });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(11);
  });

  it('permet à un propriétaire de supprimer un article', async () => {
    const app = createApp();
    const res = await request(app)
      .delete(`/api/menu-items/${createdId}`)
      .set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(204);
    createdId = null;
  });

  it('renvoie aussi les articles indisponibles pour le propriétaire', async () => {
    const app = createApp();
    const itemRes = await request(app)
      .post('/api/menu-items')
      .set('Cookie', `token=${ownerToken}`)
      .send({ name: 'Article Indisponible Test', description: 'd', category: 'pizza', price: 9, image: 'images/test3.jpg', available: false });

    const listRes = await request(app).get('/api/menu-items').set('Cookie', `token=${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((item) => item.id === itemRes.body.id && item.available === false)).toBe(true);

    await prisma.menuItem.delete({ where: { id: itemRes.body.id } });
  });
});
