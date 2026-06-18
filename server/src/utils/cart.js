const DELIVERY_FEE = 2;

function computeOrderTotal(items) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return subtotal + DELIVERY_FEE;
}

module.exports = { computeOrderTotal, DELIVERY_FEE };
