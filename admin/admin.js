async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });

  if (res.status === 401) {
    window.location.href = 'login.html';
    throw new Error('Non authentifié');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Erreur serveur');
  }

  return res.status === 204 ? null : res.json();
}

function hideOwnerOnlyNav() {
  if (localStorage.getItem('admin-role') !== 'owner') {
    document.querySelectorAll('[data-owner-only]').forEach((el) => el.remove());
  }
}

async function logout() {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  localStorage.removeItem('admin-role');
  localStorage.removeItem('admin-name');
  window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', () => {
  hideOwnerOnlyNav();
  const nameEl = document.getElementById('admin-user-name');
  if (nameEl) {
    nameEl.textContent = localStorage.getItem('admin-name') || '';
  }
});
