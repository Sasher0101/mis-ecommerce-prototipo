const { buildApp, signUp, bearer, goodCard, request } = require('../helpers');

describe('CP-N03 Entradas maliciosas (inyección SQL y XSS)', () => {
  const sqli = ["' OR '1'='1", "admin'--", "1; DROP TABLE usuarios;--"];
  const xss = ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>'];
  const { app } = buildApp();

  test.each(sqli)('login con carga SQL "%s" no autentica', async (payload) => {
    const res = await request(app).post('/api/sesion').send({ email: payload, password: payload });
    expect(res.status).toBe(401);
  });
  test.each(sqli)('búsqueda con carga SQL "%s" se trata como texto literal', async (payload) => {
    const res = await request(app).get('/api/productos').query({ q: payload });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
  test.each(xss)('el nombre con script "%s" se guarda neutralizado', async (payload) => {
    const email = `x${Math.random().toString(16).slice(2)}@correo.com`;
    const res = await request(app).post('/api/clientes').send({ email, password: 'Clave1234', name: payload });
    expect(res.status).toBe(201);
    expect(res.body.name).not.toMatch(/[<>"]/);
  });
  test('un JSON mal formado devuelve 400 y no expone la traza', async () => {
    const res = await request(app).post('/api/clientes').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });
  test('cuerpo demasiado grande se rechaza', async () => {
    const res = await request(app).post('/api/clientes').send({ email: 'a@b.com', password: 'Clave1234', name: 'x'.repeat(60000) });
    expect(res.status).toBe(413);
  });
  test('las respuestas incluyen cabeceras de protección y no revelan el framework', async () => {
    const res = await request(app).get('/api/salud');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('CP-N04 Acceso a pedidos de otro cliente (IDOR)', () => {
  test('modificar el identificador en la dirección devuelve 403', async () => {
    const ctx = buildApp();
    const a = await signUp(ctx.app, 'a@correo.com');
    const b = await signUp(ctx.app, 'b@correo.com');
    await request(ctx.app).post('/api/carrito').set(bearer(a)).send({ productId: 2, quantity: 1 });
    const order = (await request(ctx.app).post('/api/pedidos').set(bearer(a)).send({ deliveryMethod: 'recojo en tienda' })).body;
    expect((await request(ctx.app).get(`/api/pedidos/${order.id}`).set(bearer(b))).status).toBe(403);
    expect((await request(ctx.app).post(`/api/pedidos/${order.id}/pago`).set(bearer(b)).send({ card: goodCard })).status).toBe(403);
    expect((await request(ctx.app).get('/api/pedidos').set(bearer(b))).body).toEqual([]);
  });
});

describe('Autenticación', () => {
  test('rutas protegidas sin token devuelven 401', async () => {
    const { app } = buildApp();
    for (const [method, path] of [['get', '/api/carrito'], ['get', '/api/pedidos'], ['post', '/api/pedidos']]) {
      expect((await request(app)[method](path)).status).toBe(401);
    }
  });
  test('el bloqueo por intentos fallidos responde 429', async () => {
    const { app } = buildApp();
    await signUp(app, 'z@correo.com');
    for (let i = 0; i < 5; i++) await request(app).post('/api/sesion').send({ email: 'z@correo.com', password: 'mala' });
    expect((await request(app).post('/api/sesion').send({ email: 'z@correo.com', password: 'Clave1234' })).status).toBe(429);
  });
});
