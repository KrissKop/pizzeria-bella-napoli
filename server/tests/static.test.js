const request = require('supertest');
const { createApp } = require('../src/app');

describe('Service des fichiers statiques', () => {
  it('sert index.html à la racine', async () => {
    const app = createApp();
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Pizzeria Bella Napoli');
  });

  it('sert menu.html', async () => {
    const app = createApp();
    const res = await request(app).get('/menu.html');
    expect(res.status).toBe(200);
  });

  it('sert css/style.css', async () => {
    const app = createApp();
    const res = await request(app).get('/css/style.css');
    expect(res.status).toBe(200);
  });

  it("ne sert jamais le fichier .env du serveur", async () => {
    const app = createApp();
    const res = await request(app).get('/.env');
    expect(res.status).toBe(404);
  });
});
