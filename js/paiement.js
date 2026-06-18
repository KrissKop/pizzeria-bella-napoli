let stripe;
let cardElement;

async function initStripe() {
  const configRes = await fetch('/api/payments/config');
  const { publishableKey } = await configRes.json();
  stripe = Stripe(publishableKey);
  const elements = stripe.elements();
  cardElement = elements.create('card');
  cardElement.mount('#stripe-card-element');
  cardElement.on('change', (event) => {
    document.getElementById('stripe-card-errors').textContent = event.error ? event.error.message : '';
  });
}

function toggleCardForm() {
  const selected = document.querySelector('input[name="payment-method"]:checked').value;
  document.getElementById('card-form').style.display = selected === 'card' ? 'block' : 'none';
}

document.addEventListener('DOMContentLoaded', () => {
  if (!window.location.pathname.includes('paiement.html')) {
    return;
  }

  initStripe();
  toggleCardForm();
  document.querySelectorAll('input[name="payment-method"]').forEach((radio) => {
    radio.addEventListener('change', toggleCardForm);
  });
});

async function submitOrder(paymentMethod, name, address, phone, instructions, stripePaymentId) {
  const fullAddress = instructions ? `${address} — ${instructions}` : address;

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: name,
      address: fullAddress,
      phone,
      paymentMethod,
      stripePaymentId: stripePaymentId || null,
      items: cart,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Erreur lors de la création de la commande');
  }

  return res.json();
}

async function placeOrder() {
  if (cart.length === 0) {
    alert('Votre panier est vide ! Ajoutez des articles avant de commander.');
    window.location.href = 'commande.html';
    return;
  }

  const name = document.getElementById('delivery-name').value;
  const address = document.getElementById('delivery-address').value;
  const phone = document.getElementById('delivery-phone').value;
  const instructions = document.getElementById('delivery-instructions').value;
  const paymentMethod = document.querySelector('input[name="payment-method"]:checked').value;

  if (!name || !address || !phone) {
    alert('Veuillez remplir tous les champs obligatoires !');
    return;
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0) + 2;

  try {
    let stripePaymentId = null;

    if (paymentMethod === 'card') {
      const intentRes = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: total }),
      });
      const { clientSecret, paymentIntentId } = await intentRes.json();

      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: { card: cardElement, billing_details: { name } },
      });

      if (result.error) {
        document.getElementById('stripe-card-errors').textContent = result.error.message;
        return;
      }

      stripePaymentId = paymentIntentId;
    }

    const order = await submitOrder(paymentMethod, name, address, phone, instructions, stripePaymentId);

    localStorage.setItem('last-order-id', order.id);
    localStorage.setItem('last-order-total', order.total);
    localStorage.setItem('last-order-address', order.address);
    localStorage.setItem('last-order-phone', order.phone);

    localStorage.removeItem('cart');
    cart = [];

    window.location.href = 'confirmation.html';
  } catch (err) {
    alert(err.message || 'Une erreur est survenue, veuillez réessayer.');
  }
}
