const request = require('supertest');
const { createApp } = require('../src/app');

function buildApp(options) {
  const ctx = createApp(options);
  ctx.services.auth.createAdmin('admin@mattinnova.test', 'Admin12345');
  return ctx;
}

async function signUp(app, email = 'cliente@correo.com', password = 'Clave1234') {
  await request(app).post('/api/clientes').send({ email, password, name: 'Cliente' });
  const res = await request(app).post('/api/sesion').send({ email, password });
  return res.body.token;
}

async function adminToken(app) {
  const res = await request(app).post('/api/sesion').send({ email: 'admin@mattinnova.test', password: 'Admin12345' });
  return res.body.token;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const goodCard = { number: '4111111111111111' };

module.exports = { buildApp, signUp, adminToken, bearer, goodCard, request };
