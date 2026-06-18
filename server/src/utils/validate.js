function requireFields(body, fields) {
  const missing = fields.filter((field) => body[field] === undefined || body[field] === null || String(body[field]).trim() === '');
  if (missing.length > 0) {
    const err = new Error(`Champs requis manquants : ${missing.join(', ')}`);
    err.status = 400;
    throw err;
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { requireFields, isValidEmail };
