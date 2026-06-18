const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');

describe('GET /api/menu', () => {
  const name = 'Test Pizza Temporaire';

  beforeAll(async () => {
    await prisma.menuItem.create({
      data: { name, description: 'desc', category: 'pizza', price: 10, image: 'images/test.jpg' },
    });
  });

  afterAll(async () => {
    await prisma.menuItem.delete({ where: { name } });
    await prisma.$disconnect();
  });

  it('renvoie la liste des articles disponibles, incluant le nouvel article', async () => {
    const app = createApp();
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.some((item) => item.name === name)).toBe(true);
  });
});
