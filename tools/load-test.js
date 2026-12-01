// CP-N01 (carga nominal) y CP-N02 (estrés y recuperación) con autocannon.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const autocannon = require('autocannon');

const PORT = 3100;
const BASE = `http://127.0.0.1:${PORT}`;
const NOMINAL_SECONDS = Number(process.env.NOMINAL_SECONDS) || 30;
const STAGE_SECONDS = Number(process.env.STAGE_SECONDS) || 10;

function waitForServer() {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    (function tryOnce() {
      http.get(`${BASE}/api/salud`, (res) => { res.resume(); resolve(); }).on('error', () => {
        if (Date.now() - started > 10000) reject(new Error('El servidor no inició'));
        else setTimeout(tryOnce, 200);
      });
    })();
  });
}

function login() {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ email: 'admin@mattinnova.test', password: 'Admin12345' });
    const req = http.request(`${BASE}/api/sesion`, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve(JSON.parse(data).token));
    });
    req.on('error', reject);
    req.end(body);
  });
}

function run(connections, duration, token) {
  const headers = { authorization: `Bearer ${token}` };
  return autocannon({
    url: BASE,
    connections,
    duration,
    timeout: 10,
    requests: [
      { method: 'GET', path: '/api/productos' },
      { method: 'GET', path: '/api/productos?q=mouse' },
      { method: 'GET', path: '/api/productos/1' },
      { method: 'GET', path: '/api/carrito', headers }
    ]
  });
}

function summarize(label, connections, r) {
  const failures = r.errors + r.timeouts + r.non2xx;
  return {
    etapa: label,
    conexiones: connections,
    solicitudes: r.requests.total,
    solicitudes_por_s: Math.round(r.requests.average),
    latencia_media_ms: r.latency.average,
    latencia_p50_ms: r.latency.p50,
    latencia_p90_ms: r.latency.p90,
    latencia_p97_5_ms: r.latency.p97_5,
    latencia_p99_ms: r.latency.p99,
    errores: failures,
    tasa_error_pct: Number(((failures / Math.max(r.requests.total, 1)) * 100).toFixed(3))
  };
}

async function main() {
  const server = spawn('node', [path.join(__dirname, '..', 'src', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  const results = { nominal: null, estres: [], recuperacion: null };
  try {
    await waitForServer();
    const token = await login();
    console.log(`Carga nominal: 50 conexiones, ${NOMINAL_SECONDS} s`);
    results.nominal = summarize('nominal', 50, await run(50, NOMINAL_SECONDS, token));
    for (const c of [100, 200, 400, 800]) {
      console.log(`Estrés: ${c} conexiones, ${STAGE_SECONDS} s`);
      results.estres.push(summarize(`estres-${c}`, c, await run(c, STAGE_SECONDS, token)));
    }
    console.log('Recuperación: 50 conexiones');
    results.recuperacion = summarize('recuperacion', 50, await run(50, STAGE_SECONDS, token));
  } finally {
    server.kill();
  }
  fs.writeFileSync(path.join(__dirname, '..', 'evidence', '08_carga.json'), JSON.stringify(results, null, 2));
  console.table([results.nominal, ...results.estres, results.recuperacion].map((r) => ({
    etapa: r.etapa, con: r.conexiones, 'req/s': r.solicitudes_por_s, 'media ms': r.latencia_media_ms,
    'p50 ms': r.latencia_p50_ms, 'p97.5 ms': r.latencia_p97_5_ms, 'p99 ms': r.latencia_p99_ms, 'error %': r.tasa_error_pct
  })));
}

main().catch((err) => { console.error(err); process.exit(1); });
