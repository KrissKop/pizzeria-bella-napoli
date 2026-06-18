const { computeOrderTotal } = require('../../src/utils/cart');

describe('computeOrderTotal', () => {
  it('additionne les articles et ajoute les frais de livraison', () => {
    const total = computeOrderTotal([
      { price: 12, quantity: 2 },
      { price: 3, quantity: 1 },
    ]);
    expect(total).toBe(12 * 2 + 3 + 2);
  });

  it('renvoie seulement les frais de livraison pour un panier vide', () => {
    expect(computeOrderTotal([])).toBe(2);
  });
});
