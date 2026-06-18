const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { hashPassword } = require('../../src/utils/password');

describe('POST /api/auth/login', () => {
  const email = 'test-auth@bellanapoli.fr';
  const password = 'MotDePasseTest123!';

  beforeAll(async () => {
    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: { email, passwordHash, name: 'Test Auth', role: 'owner' },
    });
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { email } });
    await prisma.$disconnect();
  });

  it('connecte avec les bons identifiants et pose un cookie token', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('owner');
    expect(res.headers['set-cookie'][0]).toMatch(/token=/);
  });

  it('refuse un mauvais mot de passe', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email, password: 'mauvais' });
    expect(res.status).toBe(401);
  });

  it('refuse un email inconnu', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'inconnu@bellanapoli.fr', password });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('supprime le cookie token', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/);
  });
});
