// Priorización de pruebas de regresión por riesgo (Calidad 4.0, técnica ligera sin modelo de lenguaje).
// puntaje = 3 * (el test depende de un archivo cambiado) + 2 * riesgo del módulo + 5 * tasa histórica de fallos
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const RISK = { orders: 1, auth: 0.8, cart: 0.6, whatsapp: 0.6, reports: 0.4, chatbot: 0.4, validators: 0.4, catalog: 0.2 };

function listTests(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return listTests(full);
    return e.name.endsWith('.test.js') ? [full] : [];
  });
}

function requires(file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(file)) return seen;
  seen.add(file);
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/require\('(\.[^']+)'\)/g)) {
    const target = path.resolve(path.dirname(file), m[1]);
    requires(fs.existsSync(`${target}.js`) ? `${target}.js` : target, seen);
  }
  return seen;
}

function rank(changed) {
  const history = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', 'historial.json'), 'utf8'));
  return listTests(path.join(ROOT, 'tests')).map((t) => {
    const rel = path.relative(ROOT, t);
    const deps = [...requires(t)].map((d) => path.relative(ROOT, d));
    const hit = changed.filter((c) => deps.includes(c));
    const risk = Math.max(0, ...deps.map((d) => RISK[path.basename(d, '.js')] || 0));
    const h = history[rel] || { ejecuciones: 1, fallos: 0 };
    const score = 3 * (hit.length ? 1 : 0) + 2 * risk + 5 * (h.fallos / h.ejecuciones);
    return { test: rel, afectado: hit.length > 0, puntaje: Number(score.toFixed(2)) };
  }).sort((a, b) => b.puntaje - a.puntaje);
}

if (require.main === module) {
  const changed = process.argv.slice(2);
  const ranking = rank(changed);
  console.log(`Archivos cambiados: ${changed.join(', ') || '(ninguno)'}`);
  console.table(ranking);
  const selected = ranking.filter((r) => r.afectado).map((r) => r.test);
  console.log(`Seleccionadas: ${selected.length} de ${ranking.length}`);
  fs.writeFileSync(path.join(ROOT, 'evidence', 'seleccion.txt'), selected.join('\n'));
}

module.exports = { rank };
