function renderEmployeeRow(employee) {
  const date = new Date(employee.createdAt).toLocaleDateString('fr-FR');

  return `
    <tr>
      <td>${employee.name}</td>
      <td>${employee.email}</td>
      <td>${date}</td>
      <td><button onclick="deleteEmployee(${employee.id})" class="btn">Supprimer</button></td>
    </tr>
  `;
}

async function loadEmployees() {
  const employees = await apiFetch('/api/employees');
  document.getElementById('employees-list').innerHTML = employees.map(renderEmployeeRow).join('');
}

async function deleteEmployee(id) {
  if (!confirm('Supprimer ce compte employé ?')) return;
  await apiFetch(`/api/employees/${id}`, { method: 'DELETE' });
  loadEmployees();
}

document.getElementById('employee-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  await apiFetch('/api/employees', {
    method: 'POST',
    body: JSON.stringify({
      name: document.getElementById('employee-name').value,
      email: document.getElementById('employee-email').value,
      password: document.getElementById('employee-password').value,
    }),
  });

  e.target.reset();
  loadEmployees();
});

document.addEventListener('DOMContentLoaded', loadEmployees);
