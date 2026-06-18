const { requireRole } = require('../../src/middleware/requireRole');

function mockRes() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() };
}

describe('requireRole', () => {
  it("laisse passer un rôle autorisé", () => {
    const middleware = requireRole('owner', 'employee');
    const req = { user: { role: 'employee' } };
    const res = mockRes();
    const next = jest.fn();
    middleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('renvoie 403 pour un rôle non autorisé', () => {
    const middleware = requireRole('owner');
    const req = { user: { role: 'employee' } };
    const res = mockRes();
    const next = jest.fn();
    middleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
