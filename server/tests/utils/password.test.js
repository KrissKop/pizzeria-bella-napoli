const { hashPassword, verifyPassword } = require('../../src/utils/password');

describe('password utils', () => {
  it('hash puis vérifie correctement un mot de passe', async () => {
    const hash = await hashPassword('motdepasse123');
    expect(hash).not.toBe('motdepasse123');
    expect(await verifyPassword('motdepasse123', hash)).toBe(true);
  });

  it('rejette un mauvais mot de passe', async () => {
    const hash = await hashPassword('motdepasse123');
    expect(await verifyPassword('mauvais', hash)).toBe(false);
  });
});
