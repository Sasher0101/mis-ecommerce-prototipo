const { buildApp, signUp, adminToken, bearer, goodCard, request } = require('../helpers');

describe('CP-F04 Búsqueda de productos (API)', () => {
  const { app } = buildApp();
  test('producto existente devuelve resultados', async () => {
    const res = await request(app).get('/api/productos').query({ q: 'mouse' });
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });
  test('producto inexistente devuelve lista vacía', async () => {
    const res = await request(app).get('/api/productos').query({ q: 'xyzinexistente' });
    expect(res.body).toEqual([]);
  });
  test('búsqueda vacía devuelve todo el catálogo', async () => {
    expect((await request(app).get('/api/productos')).body).toHaveLength(12);
  });
  test('detalle de producto y 404', async () => {
    expect((await request(app).get('/api/productos/1')).body.name).toMatch(/Laptop/);
    expect((await request(app).get('/api/productos/999')).status).toBe(404);
  });
});

describe('CP-F05 / CP-F06 Pedido y pago (API)', () => {
  async function pedido(ctx, token) {
    await request(ctx.app).post('/api/carrito').set(bearer(token)).send({ productId: 2, quantity: 2 });
    const res = await request(ctx.app).post('/api/pedidos').set(bearer(token))
      .send({ deliveryMethod: 'delivery', address: 'Jr. Lima 456, Chincha' });
    return res.body;
  }

  test('crear pedido devuelve 201, número y estado pendiente de pago', async () => {
    const ctx = buildApp();
    const token = await signUp(ctx.app);
    const res = await request(ctx.app).post('/api/carrito').set(bearer(token)).send({ productId: 2, quantity: 2 });
    expect(res.body.total).toBe(119.8);
    const order = await pedido(ctx, token);
    expect(order).toMatchObject({ label: 'pendiente de pago' });
  });

  test('tarjeta aprobada: pasa a pagado y envía WhatsApp', async () => {
    const ctx = buildApp();
    const token = await signUp(ctx.app);
    const order = await pedido(ctx, token);
    const res = await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(token))
      .send({ card: goodCard, phone: '51999111222' });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe('pagado');
    expect(ctx.waClient.sent).toHaveLength(1);
    expect(ctx.waClient.sent[0].message).toContain(order.number);
  });

  test('tarjeta rechazada: el pedido sigue pendiente', async () => {
    const ctx = buildApp();
    const token = await signUp(ctx.app);
    const order = await pedido(ctx, token);
    const res = await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(token))
      .send({ card: { number: '4111111111110000' } });
    expect(res.status).toBe(402);
    expect((await request(ctx.app).get(`/api/pedidos/${order.id}`).set(bearer(token))).body.status).toBe('registrado');
  });

  test('pasarela sin respuesta: 503, pedido conservado y reintento posible', async () => {
    let mode = 'caida';
    const ctx = buildApp({
      gateway: { charge: () => (mode === 'caida' ? new Promise(() => {}) : Promise.resolve({ status: 'aprobado' })) }
    });
    const token = await signUp(ctx.app);
    const order = await pedido(ctx, token);
    const fail = await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(token)).send({ card: goodCard });
    expect(fail.status).toBe(503);
    mode = 'ok';
    const retry = await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(token)).send({ card: goodCard });
    expect(retry.status).toBe(200);
  }, 10000);

  test('si WhatsApp falla, el pago se confirma igual y el mensaje queda en cola', async () => {
    const ctx = buildApp({ whatsappClient: { send: async () => { throw new Error('API caída'); } } });
    const token = await signUp(ctx.app);
    const order = await pedido(ctx, token);
    const res = await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(token))
      .send({ card: goodCard, phone: '51999111222' });
    expect(res.status).toBe(200);
    expect(res.body.notification).toMatchObject({ sent: false, queued: true });
    expect(ctx.store.outbox).toHaveLength(1);
  });
});

describe('CP-F10 Reporte por API y control de acceso', () => {
  test('el administrador consulta ventas; el cliente recibe 403; sin sesión 401', async () => {
    const ctx = buildApp();
    const client = await signUp(ctx.app);
    const admin = await adminToken(ctx.app);
    const day = new Date().toISOString().slice(0, 10);
    const q = { desde: day, hasta: day };
    expect((await request(ctx.app).get('/api/reportes/ventas').query(q).set(bearer(admin))).status).toBe(200);
    expect((await request(ctx.app).get('/api/reportes/ventas').query(q).set(bearer(client))).status).toBe(403);
    expect((await request(ctx.app).get('/api/reportes/ventas').query(q)).status).toBe(401);
  });
});

describe('Chatbot por API', () => {
  test('requiere sesión y responde', async () => {
    const ctx = buildApp();
    expect((await request(ctx.app).post('/api/chatbot').send({ mensaje: 'hola' })).status).toBe(401);
    const token = await signUp(ctx.app);
    const res = await request(ctx.app).post('/api/chatbot').set(bearer(token)).send({ mensaje: 'horario de atención' });
    expect(res.body.handoff).toBe(false);
  });
});
