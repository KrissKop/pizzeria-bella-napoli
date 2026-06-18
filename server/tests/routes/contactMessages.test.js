const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/contact-messages', () => {
  const ownerToken = signToken({ id: 995, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 994, role: 'employee', name: 'Employee Test' });
  let messageId;

  beforeAll(async () => {
    const message = await prisma.contactMessage.create({
      data: { name: 'Test', email: 'test@test.fr', message: 'Message test' },
    });
    messageId = message.id;
  });

  afterAll(async () => {
    await prisma.contactMessage.delete({ where: { id: messageId } }).catch(() => {});
  });

  it('refuse un employé (403)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/contact-messages').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(403);
  });

  it('renvoie les messages pour le propriétaire', async () => {
    const app = createApp();
    const res = await request(app).get('/api/contact-messages').set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((m) => m.id === messageId)).toBe(true);
  });

  it('marque un message comme lu', async () => {
    const app = createApp();
    const res = await request(app).patch(`/api/contact-messages/${messageId}`).set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.read).toBe(true);
  });
});
