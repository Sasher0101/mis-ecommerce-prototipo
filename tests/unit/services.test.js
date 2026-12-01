const { buildOrderMessage, createWhatsappService } = require('../../src/services/whatsapp');
const { createStore } = require('../../src/store');
const { buildApp } = require('../helpers');

describe('CP-F08 Mensaje de WhatsApp', () => {
  test('incluye el número de pedido y el total correctos', () => {
    const msg = buildOrderMessage({ number: 'PED-1001', total: 179.7 });
    expect(msg).toContain('PED-1001');
    expect(msg).toContain('S/ 179.70');
  });
  test('si el cliente de WhatsApp falla, el mensaje queda en cola y luego se reenvía', async () => {
    const store = createStore();
    let fail = true;
    const sent = [];
    const wa = createWhatsappService(store, {
      send: async (p, m) => { if (fail) throw new Error('caído'); sent.push({ p, m }); }
    });
    const r = await wa.notifyOrder({ number: 'PED-1', total: 10 }, '999111222');
    expect(r).toMatchObject({ sent: false, queued: true });
    expect(store.outbox).toHaveLength(1);
    fail = false;
    expect((await wa.retryOutbox()).pending).toBe(0);
    expect(sent).toHaveLength(1);
  });
});

describe('CP-F09 Chatbot', () => {
  function setup() {
    const ctx = buildApp();
    const user = ctx.services.auth.register({ email: 'c@c.com', password: 'Clave1234' });
    ctx.services.cart.add(user.id, 8, 1);
    const order = ctx.services.orders.create(user, { deliveryMethod: 'recojo en tienda' });
    return { ...ctx, user, order };
  }
  test('responde con el estado correcto de un pedido propio', () => {
    const { services, user, order } = setup();
    expect(services.chatbot.reply(user, `¿Cómo va mi pedido ${order.number}?`).answer).toContain('pendiente de pago');
  });
  test('ante una pregunta fuera de alcance deriva a un asesor', () => {
    const { services, user } = setup();
    expect(services.chatbot.reply(user, '¿Cuál es el sentido de la vida?')).toMatchObject({ handoff: true });
  });
  test('no revela pedidos de otro cliente', () => {
    const { services, order } = setup();
    const other = services.auth.register({ email: 'o@o.com', password: 'Clave1234' });
    const r = services.chatbot.reply(other, `estado de ${order.number}`);
    expect(r.handoff).toBe(true);
    expect(r.answer).not.toContain('pendiente');
  });
  test('mensaje vacío', () => {
    const { services, user } = setup();
    expect(services.chatbot.reply(user, '   ').handoff).toBe(false);
  });
  test('responde por el horario de atención', () => {
    const { services, user } = setup();
    expect(services.chatbot.reply(user, '¿Cuál es el horario?').answer).toMatch(/lunes a sábado/);
  });
});

describe('CP-F10 Reportes de ventas (valores límite de fechas)', () => {
  function setup() {
    const ctx = buildApp();
    const admin = [...ctx.store.users.values()].find((u) => u.role === 'admin');
    return { ...ctx, admin };
  }
  const today = new Date().toISOString().slice(0, 10);
  test('rango sin pedidos devuelve cero', () => {
    const { services, admin } = setup();
    expect(services.reports.sales(admin, today, today)).toMatchObject({ orders: 0, total: 0 });
  });
  test('el total coincide con los pedidos pagados del rango y excluye los no pagados', async () => {
    const ctx = setup();
    const u = ctx.services.auth.register({ email: 'c@c.com', password: 'Clave1234' });
    ctx.services.cart.add(u.id, 2, 2); // 119.80
    const paid = ctx.services.orders.create(u, { deliveryMethod: 'recojo en tienda' });
    ctx.services.cart.add(u.id, 8, 1); // 29.90, queda sin pagar
    ctx.services.orders.create(u, { deliveryMethod: 'recojo en tienda' });
    await ctx.services.orders.pay(u, paid.id, { number: '4111111111111111' });
    expect(ctx.services.reports.sales(ctx.admin, today, today)).toMatchObject({ orders: 1, total: 119.8 });
  });
  test('rango invertido y fechas con formato incorrecto se rechazan', () => {
    const { services, admin } = setup();
    expect(() => services.reports.sales(admin, '2026-02-01', '2026-01-01')).toThrow(/posterior/);
    expect(() => services.reports.sales(admin, '01/02/2026', today)).toThrow(/no es válida/);
    expect(() => services.reports.sales(admin, '2026-13-45', today)).toThrow(/no es válida/);
  });
  test('un cliente no puede ver reportes', () => {
    const ctx = setup();
    const u = ctx.services.auth.register({ email: 'c@c.com', password: 'Clave1234' });
    expect(() => ctx.services.reports.sales(u, today, today)).toThrow(/administrador/);
  });
});
