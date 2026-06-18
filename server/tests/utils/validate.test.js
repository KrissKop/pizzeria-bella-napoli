const { requireFields, isValidEmail } = require('../../src/utils/validate');

describe('requireFields', () => {
  it('ne lève pas d\'erreur si tous les champs sont présents', () => {
    expect(() => requireFields({ name: 'Jean', email: 'a@b.com' }, ['name', 'email'])).not.toThrow();
  });

  it('lève une erreur 400 si un champ est manquant', () => {
    try {
      requireFields({ name: 'Jean' }, ['name', 'email']);
      throw new Error('aurait dû lever une erreur');
    } catch (err) {
      expect(err.status).toBe(400);
      expect(err.message).toContain('email');
    }
  });
});

describe('isValidEmail', () => {
  it('valide un email correct', () => {
    expect(isValidEmail('jean@bellanapoli.fr')).toBe(true);
  });

  it('rejette un email incorrect', () => {
    expect(isValidEmail('pas-un-email')).toBe(false);
  });
});
