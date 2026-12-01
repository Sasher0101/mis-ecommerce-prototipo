// Ciclo detección → corrección → verificación: aplica correcciones automáticas de estilo (eslint --fix)
// y las conserva solo si la batería de pruebas sigue en verde; si no, restaura los archivos originales.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..', '..'));
const run = (args) => spawnSync('npx', args, { cwd: root, encoding: 'utf8' });

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sources(full);
    return e.name.endsWith('.js') ? [full] : [];
  });
}

function countProblems() {
  const out = JSON.parse(run(['eslint', 'src', '--format', 'json']).stdout || '[]');
  return out.reduce((n, f) => n + f.errorCount + f.warningCount, 0);
}

const backup = new Map(sources(path.join(root, 'src')).map((f) => [f, fs.readFileSync(f, 'utf8')]));
const before = countProblems();
console.log(`Hallazgos antes: ${before}`);
run(['eslint', 'src', '--fix']);
const after = countProblems();
console.log(`Hallazgos después de la corrección automática: ${after}`);
const tests = run(['jest', '--runInBand', '--silent']);
if (tests.status === 0) {
  console.log('Pruebas en verde: se conservan las correcciones.');
} else {
  backup.forEach((text, file) => fs.writeFileSync(file, text));
  console.log('Pruebas en rojo: se restauran los archivos originales.');
}
console.log(JSON.stringify({ antes: before, despues: after, conservada: tests.status === 0 }));
