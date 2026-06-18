// ===== CART FUNCTIONALITY =====
let cart = JSON.parse(localStorage.getItem('cart')) || [];

// Add to cart
function addToCart(name, price, image) {
    const existingItem = cart.find(item => item.name === name);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ name, price, image, quantity: 1 });
    }
    localStorage.setItem('cart', JSON.stringify(cart));
    alert(`${name} a été ajouté au panier !`);
    updateCart();
}

// Add a pizza to the cart, taking the chosen size (Petite/Grande) into account
function orderPizza(selectId, baseName, image) {
    const select = document.getElementById(selectId);
    const option = select.options[select.selectedIndex];
    const price = parseFloat(select.value);
    const size = option.dataset.size;
    addToCart(`${baseName} (${size})`, price, image);
}

// Remove from cart
function removeFromCart(index) {
    cart.splice(index, 1);
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCart();
}

// Update cart display
function updateCart() {
    const cartContainer = document.getElementById('cart-items');
    const cartSubtotal = document.getElementById('cart-subtotal');
    const cartTotal = document.getElementById('cart-total');

    if (!cartContainer) return;

    cartContainer.innerHTML = '';
    let subtotal = 0;

    if (cart.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="6" class="empty-cart-message">Votre panier est vide. Ajoutez des articles depuis le <a href="menu.html">menu</a>.</td>`;
        cartContainer.appendChild(row);
    }

    cart.forEach((item, index) => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><img src="${item.image}" alt="${item.name}"></td>
            <td>${item.name}</td>
            <td>${item.quantity}</td>
            <td>${item.price}€</td>
            <td>${itemTotal}€</td>
            <td><button onclick="removeFromCart(${index})" class="btn" style="padding: 0.25rem 0.5rem;">❌</button></td>
        `;
        cartContainer.appendChild(row);
    });

    if (cartSubtotal) {
        cartSubtotal.textContent = `${subtotal}€`;
    }
    if (cartTotal) {
        cartTotal.textContent = `${subtotal + 2}€`;
    }

    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        if (cart.length === 0) {
            checkoutBtn.classList.add('disabled');
            checkoutBtn.removeAttribute('href');
        } else {
            checkoutBtn.classList.remove('disabled');
            checkoutBtn.setAttribute('href', 'paiement.html');
        }
    }
}

// ===== MENU FILTERING =====
function filterMenu(category) {
    const items = document.querySelectorAll('#menu-items .pizza-card');
    const buttons = document.querySelectorAll('.menu-filters button');

    // Update active button
    buttons.forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');

    // Filter items
    items.forEach(item => {
        if (category === 'all' || item.dataset.category === category) {
            item.style.display = 'block';
        } else {
            item.style.display = 'none';
        }
    });
}

// ===== MENU LOADING (depuis le backend) =====
async function loadMenu() {
  const container = document.getElementById('menu-items');
  if (!container) return;

  try {
    const res = await fetch('/api/menu');
    const items = await res.json();
    container.innerHTML = items.map(renderMenuItem).join('');
  } catch (err) {
    container.innerHTML = '<p>Impossible de charger le menu pour le moment. Réessayez plus tard.</p>';
  }
}

function renderMenuItem(item) {
  if (item.priceLarge) {
    return `
      <div class="pizza-card" data-category="${item.category}">
        <img src="${item.image}" alt="${item.name}">
        <div class="pizza-card-content">
          <h3>${item.name}</h3>
          <p>${item.description}</p>
          <select class="size-select" id="size-${item.id}-menu">
            <option value="${item.price}" data-size="Petite">Petite - ${item.price}€</option>
            <option value="${item.priceLarge}" data-size="Grande">Grande - ${item.priceLarge}€</option>
          </select>
          <button onclick="orderPizza('size-${item.id}-menu', '${item.name}', '${item.image}')" class="add-to-cart">Ajouter au panier</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="pizza-card" data-category="${item.category}">
      <img src="${item.image}" alt="${item.name}">
      <div class="pizza-card-content">
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <p class="price">${item.price}€</p>
        <button onclick="addToCart('${item.name}', ${item.price}, '${item.image}')" class="add-to-cart">Ajouter au panier</button>
      </div>
    </div>
  `;
}

// ===== ORDER PLACEMENT =====
function placeOrder() {
    if (cart.length === 0) {
        alert('Votre panier est vide ! Ajoutez des articles avant de commander.');
        window.location.href = 'commande.html';
        return;
    }

    const name = document.getElementById('delivery-name').value;
    const address = document.getElementById('delivery-address').value;
    const phone = document.getElementById('delivery-phone').value;
    const paymentMethod = document.querySelector('input[name="payment-method"]:checked').value;

    if (!name || !address || !phone) {
        alert('Veuillez remplir tous les champs obligatoires !');
        return;
    }

    // Store order details for confirmation page (before clearing the cart)
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0) + 2;
    localStorage.setItem('order-total', total);
    localStorage.setItem('order-name', name);
    localStorage.setItem('order-address', address);
    localStorage.setItem('order-phone', phone);
    localStorage.setItem('order-payment', paymentMethod);

    // Simulate order placement
    localStorage.removeItem('cart');
    cart = [];

    // Redirect to confirmation
    window.location.href = 'confirmation.html';
}

// ===== CONFIRMATION PAGE =====
document.addEventListener('DOMContentLoaded', () => {
    // Load order details if on confirmation page
    if (window.location.pathname.includes('confirmation.html')) {
        const orderId = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
        document.getElementById('order-id').textContent = orderId;

        const name = localStorage.getItem('order-name') || 'Non spécifié';
        const address = localStorage.getItem('order-address') || 'Non spécifié';
        const phone = localStorage.getItem('order-phone') || 'Non spécifié';
        const payment = localStorage.getItem('order-payment') || 'Non spécifié';

        document.getElementById('order-address').textContent = `${address} (${phone})`;
        document.getElementById('order-email').textContent = 'votre@email.com'; // In a real app, get from form

        const total = localStorage.getItem('order-total') || '0';
        document.getElementById('order-total').textContent = `${total}€`;
    }

    // Load menu items from the backend
    if (window.location.pathname.includes('menu.html')) {
        loadMenu();
    }

    // Initialize cart on commande and paiement pages
    if (window.location.pathname.includes('commande.html') ||
        window.location.pathname.includes('paiement.html')) {
        updateCart();
    }

    // Set active nav link
    const navLinks = document.querySelectorAll('nav a');
    navLinks.forEach(link => {
        if (link.href.includes(window.location.pathname.split('/').pop())) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
});

// ===== CONTACT FORM =====
document.getElementById('contact-form')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const name = document.getElementById('contact-name').value;
    const email = document.getElementById('contact-email').value;
    const message = document.getElementById('contact-message').value;

    if (!name || !email || !message) {
        alert('Veuillez remplir tous les champs !');
        return;
    }

    try {
        const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, message }),
        });

        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            alert(body.error || "Erreur lors de l'envoi du message.");
            return;
        }

        alert('Message envoyé avec succès ! Nous vous répondrons dans les plus brefs délais.');
        this.reset();
    } catch (err) {
        alert('Erreur réseau, veuillez réessayer.');
    }
});