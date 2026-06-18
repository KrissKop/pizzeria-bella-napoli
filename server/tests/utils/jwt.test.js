const { signToken, verifyToken } = require('../../src/utils/jwt');

describe('jwt utils', () => {
  it('signe puis vérifie un token valide', () => {
    const token = signToken({ id: 1, role: 'owner' });
    const payload = verifyToken(token);
    expect(payload.id).toBe(1);
    expect(payload.role).toBe('owner');
  });

  it('rejette un token invalide', () => {
    expect(() => verifyToken('token-invalide')).toThrow();
  });
});
