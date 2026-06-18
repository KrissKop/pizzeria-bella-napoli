function renderMessageRow(message) {
  const date = new Date(message.createdAt).toLocaleString('fr-FR');

  return `
    <tr class="${message.read ? '' : 'unread'}">
      <td>${date}</td>
      <td>${message.name}</td>
      <td>${message.email}</td>
      <td>${message.message}</td>
      <td>${message.read ? 'Oui' : `<button onclick="markAsRead(${message.id})" class="btn">Marquer comme lu</button>`}</td>
    </tr>
  `;
}

async function loadMessages() {
  const messages = await apiFetch('/api/contact-messages');
  document.getElementById('messages-list').innerHTML = messages.map(renderMessageRow).join('');
}

async function markAsRead(id) {
  await apiFetch(`/api/contact-messages/${id}`, { method: 'PATCH' });
  loadMessages();
}

document.addEventListener('DOMContentLoaded', loadMessages);
