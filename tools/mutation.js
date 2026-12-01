// Prueba de mutación ligera: modifica una condición a la vez y verifica que alguna prueba falle.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const MUTANTS = [
  ['src/validators.js', "password.length < 8", "password.length < 7", 'límite de longitud de contraseña'],
  ['src/validators.js', "email.length <= 254", "email.length <= 255", 'límite de longitud de correo'],
  ['src/services/cart.js', "total > MAX_QTY_PER_ITEM", "total >= MAX_QTY_PER_ITEM", 'máximo por producto'],
  ['src/services/cart.js', "total > product.stock", "total >= product.stock", 'tope por inventario'],
  ['src/services/orders.js', "if (order.status !== 'registrado')", "if (order.status === 'anulado')", 'pago solo si está registrado'],
  ['src/services/orders.js', "registrado: ['pagado', 'anulado']", "registrado: ['pagado', 'enviado', 'anulado']", 'transición registrado→enviado'],
  ['src/services/orders.js', "order.userId !== user.id && user.role !== 'admin'", "user.role !== 'admin'", 'control de acceso a pedidos'],
  ['src/services/orders.js', "if (result.status !== 'aprobado')", "if (result.status === 'inexistente')", 'rechazo de pago'],
  ['src/services/orders.js', ".stock += item.quantity", ".stock += 0", 'devolución de stock al anular'],
  ['src/services/auth.js', "(store.failedLogins.get(key) || 0) >= MAX_FAILED", "(store.failedLogins.get(key) || 0) > MAX_FAILED", 'bloqueo por intentos'],
  ['src/services/auth.js', "name: escapeHtml(name || key.split('@')[0])", "name: (name || key.split('@')[0])", 'escape del nombre'],
  ['src/services/reports.js', "start > end", "start >= end", 'rango de fechas'],
  ['src/services/reports.js', "PAID_STATES.includes(o.status)", "true", 'solo pedidos pagados en reportes'],
  ['src/services/chatbot.js', "orders.listFor(user)", "[...orders.listFor(user)].concat([])", 'equivalente (no cambia el comportamiento)'],
  ['src/services/whatsapp.js', "store.outbox.push({ phone, message, attempts: 1 })", "void 0", 'cola de reintentos de WhatsApp'],
  ['src/app.js', "res.set('X-Frame-Options', 'DENY')", "void 0", 'cabecera X-Frame-Options']
];

function runJest() {
  const out = path.join(ROOT, 'evidence', 'tmp-mut.json');
  spawnSync('npx', ['jest', '--runInBand', '--silent', '--json', `--outputFile=${out}`], { cwd: ROOT, encoding: 'utf8' });
  const json = JSON.parse(fs.readFileSync(out, 'utf8'));
  const failures = json.testResults.flatMap((r) => r.assertionResults.filter((a) => a.status === 'failed')
    .map((a) => (a.failureMessages[0] || '').split('\n')[0]));
  return { killed: json.numFailedTests > 0, failed: json.numFailedTests, failures };
}

const results = [];
MUTANTS.forEach(([file, from, to, label], i) => {
  const full = path.join(ROOT, file);
  const original = fs.readFileSync(full, 'utf8');
  if (!original.includes(from)) throw new Error(`No se encontró el fragmento del mutante M${i + 1}`);
  fs.writeFileSync(full, original.replace(from, to));
  try {
    const r = runJest();
    results.push({ id: `M${String(i + 1).padStart(2, '0')}`, archivo: file, descripcion: label, ...r });
    console.log(`M${i + 1} ${r.killed ? 'detectado' : 'SOBREVIVIÓ'} (${r.failed} pruebas fallan) - ${label}`);
  } finally {
    fs.writeFileSync(full, original);
  }
});
fs.rmSync(path.join(ROOT, 'evidence', 'tmp-mut.json'), { force: true });
fs.writeFileSync(path.join(ROOT, 'evidence', '09_mutacion.json'), JSON.stringify(results, null, 2));
const killed = results.filter((r) => r.killed).length;
console.log(`Mutantes detectados: ${killed} de ${results.length} (${((killed / results.length) * 100).toFixed(1)} %)`);
