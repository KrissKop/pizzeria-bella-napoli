const STATUS_LABELS = {
  en_attente: 'En attente',
  en_preparation: 'En préparation',
  livree: 'Livrée',
  annulee: 'Annulée',
};

function renderOrderRow(order) {
  const statusOptions = Object.keys(STATUS_LABELS)
    .map((status) => `<option value="${status}" ${status === order.status ? 'selected' : ''}>${STATUS_LABELS[status]}</option>`)
    .join('');

  const paymentLabel = order.paymentMethod === 'card'
    ? (order.paid ? 'Carte (payée)' : 'Carte (en attente)')
    : 'Livraison';

  return `
    <tr>
      <td>#${order.id}</td>
      <td>${order.customerName}</td>
      <td>${order.address}</td>
      <td>${order.phone}</td>
      <td>${paymentLabel}</td>
      <td>${order.total}€</td>
      <td><span class="status-badge ${order.status}">${STATUS_LABELS[order.status]}</span></td>
      <td>
        <select onchange="updateOrderStatus(${order.id}, this.value)">
          ${statusOptions}
        </select>
      </td>
    </tr>
  `;
}

async function loadOrders() {
  const orders = await apiFetch('/api/orders');
  document.getElementById('orders-list').innerHTML = orders.map(renderOrderRow).join('');
}

async function updateOrderStatus(id, status) {
  await apiFetch(`/api/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  loadOrders();
}

document.addEventListener('DOMContentLoaded', loadOrders);
