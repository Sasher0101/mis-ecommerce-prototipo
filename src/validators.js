const MAX_QTY_PER_ITEM = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidEmail(email) {
  return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email);
}

function passwordProblems(password) {
  const problems = [];
  if (typeof password !== 'string' || password.length < 8) problems.push('mínimo 8 caracteres');
  if (!/[A-Z]/.test(password || '')) problems.push('una mayúscula');
  if (!/[a-z]/.test(password || '')) problems.push('una minúscula');
  if (!/\d/.test(password || '')) problems.push('un número');
  return problems;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isPositiveInt(n) {
  return Number.isInteger(n) && n > 0;
}

module.exports = { MAX_QTY_PER_ITEM, isValidEmail, passwordProblems, escapeHtml, isPositiveInt };
