const { AppError } = require('../errors');
const { PAID_STATES } = require('./orders');

function parseDate(value, label) {
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(d.getTime())) {
    throw new AppError(400, 'FECHA_INVALIDA', `La fecha ${label} no es válida (use AAAA-MM-DD)`);
  }
  return d;
}

function createReportService(store) {
  function sales(user, from, to) {
    if (user.role !== 'admin') throw new AppError(403, 'ACCESO_DENEGADO', 'Solo el administrador ve reportes');
    const start = parseDate(from, 'inicial');
    const end = parseDate(to, 'final');
    if (start > end) throw new AppError(400, 'RANGO_INVALIDO', 'La fecha inicial es posterior a la final');
    const endExclusive = new Date(end.getTime() + 24 * 3600 * 1000);
    const rows = [...store.orders.values()].filter((o) => {
      const t = new Date(o.createdAt);
      return PAID_STATES.includes(o.status) && t >= start && t < endExclusive;
    });
    const total = rows.reduce((s, o) => s + o.total, 0);
    return { from, to, orders: rows.length, total: Math.round(total * 100) / 100 };
  }
  return { sales };
}

module.exports = { createReportService };
