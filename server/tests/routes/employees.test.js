const request = require('supertest');
const { createApp } = require('../../src/app');
const prisma = require('../../src/db/client');
const { signToken } = require('../../src/utils/jwt');

describe('routes /api/employees', () => {
  const ownerToken = signToken({ id: 993, role: 'owner', name: 'Owner Test' });
  const employeeToken = signToken({ id: 992, role: 'employee', name: 'Employee Test' });
  let createdId;

  afterAll(async () => {
    if (createdId) await prisma.user.delete({ where: { id: createdId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('refuse un employé qui tente de lister les employés (403)', async () => {
    const app = createApp();
    const res = await request(app).get('/api/employees').set('Cookie', `token=${employeeToken}`);
    expect(res.status).toBe(403);
  });

  it('permet au propriétaire de créer un employé', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/employees')
      .set('Cookie', `token=${ownerToken}`)
      .send({ email: 'employe-test@bellanapoli.fr', password: 'MotDePasse123!', name: 'Employé Test' });
    expect(res.status).toBe(201);
    expect(res.body.passwordHash).toBeUndefined();
    createdId = res.body.id;
  });

  it("liste l'employé créé", async () => {
    const app = createApp();
    const res = await request(app).get('/api/employees').set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((e) => e.id === createdId)).toBe(true);
  });

  it("supprime l'employé", async () => {
    const app = createApp();
    const res = await request(app).delete(`/api/employees/${createdId}`).set('Cookie', `token=${ownerToken}`);
    expect(res.status).toBe(204);
    createdId = null;
  });
});
