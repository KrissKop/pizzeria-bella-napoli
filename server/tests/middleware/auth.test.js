const { requireAuth } = require('../../src/middleware/auth');
const { signToken } = require('../../src/utils/jwt');

function mockRes() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

describe('requireAuth', () => {
  it('renvoie 401 sans cookie token', () => {
    const req = { cookies: {} };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('peuple req.user avec un token valide et appelle next', () => {
    const token = signToken({ id: 1, role: 'owner', name: 'Test' });
    const req = { cookies: { token } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.role).toBe('owner');
  });

  it('renvoie 401 avec un token invalide', () => {
    const req = { cookies: { token: 'invalide' } };
    const res = mockRes();
    const next = jest.fn();
    requireAuth(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
