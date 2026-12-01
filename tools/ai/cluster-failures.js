// Agrupa mensajes de fallo parecidos (similitud de Jaccard sobre palabras) para acelerar el análisis de causas.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const tokens = (s) => new Set(s.toLowerCase().replace(/[^a-záéíóúñ0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2));
const jaccard = (a, b) => {
  const inter = [...a].filter((x) => b.has(x)).length;
  return inter / (a.size + b.size - inter || 1);
};

function cluster(messages, threshold = 0.5) {
  const groups = [];
  messages.forEach((m) => {
    const t = tokens(m.text);
    const g = groups.find((x) => jaccard(x.tokens, t) >= threshold);
    if (g) g.items.push(m);
    else groups.push({ tokens: t, items: [m] });
  });
  return groups;
}

if (require.main === module) {
  const results = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence', '09_mutacion.json'), 'utf8'));
  const messages = results.flatMap((r) => r.failures.map((text) => ({ mutante: r.id, text })));
  const groups = cluster(messages);
  const out = groups.map((g, i) => ({
    grupo: i + 1,
    fallos: g.items.length,
    mutantes: [...new Set(g.items.map((x) => x.mutante))].join(', '),
    ejemplo: g.items[0].text.slice(0, 70)
  }));
  console.log(`Fallos analizados: ${messages.length}; grupos: ${groups.length}`);
  console.table(out);
  fs.writeFileSync(path.join(ROOT, 'evidence', '10_agrupacion.json'), JSON.stringify({ fallos: messages.length, grupos: out }, null, 2));
}

module.exports = { cluster };
