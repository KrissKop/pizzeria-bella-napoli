function renderMenuItemRow(item) {
  const priceLabel = item.priceLarge ? `${item.price}€ / ${item.priceLarge}€` : `${item.price}€`;

  return `
    <tr>
      <td>${item.name}</td>
      <td>${item.category}</td>
      <td>${priceLabel}</td>
      <td><input type="checkbox" ${item.available ? 'checked' : ''} onchange="toggleAvailability(${item.id}, this.checked)"></td>
      <td><button onclick="deleteMenuItem(${item.id})" class="btn">Supprimer</button></td>
    </tr>
  `;
}

async function loadMenuItems() {
  const items = await apiFetch('/api/menu-items');
  document.getElementById('menu-items-list').innerHTML = items.map(renderMenuItemRow).join('');
}

async function toggleAvailability(id, available) {
  await apiFetch(`/api/menu-items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ available }),
  });
  loadMenuItems();
}

async function deleteMenuItem(id) {
  if (!confirm('Supprimer cet article du menu ?')) return;
  await apiFetch(`/api/menu-items/${id}`, { method: 'DELETE' });
  loadMenuItems();
}

document.getElementById('menu-item-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const priceLarge = document.getElementById('item-price-large').value;

  await apiFetch('/api/menu-items', {
    method: 'POST',
    body: JSON.stringify({
      name: document.getElementById('item-name').value,
      category: document.getElementById('item-category').value,
      description: document.getElementById('item-description').value,
      price: Number(document.getElementById('item-price').value),
      priceLarge: priceLarge ? Number(priceLarge) : null,
      image: document.getElementById('item-image').value,
    }),
  });

  e.target.reset();
  loadMenuItems();
});

document.addEventListener('DOMContentLoaded', loadMenuItems);
