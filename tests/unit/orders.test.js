const { buildApp } = require('../helpers');

function setup(gatewayResult) {
  const ctx = buildApp({ gateway: { charge: gatewayResult || (async () => ({ status: 'aprobado' })) } });
  const user = ctx.services.auth.register({ email: 'c@c.com', password: 'Clave1234' });
  const admin = [...ctx.store.users.values()].find((u) => u.role === 'admin');
  return { ...ctx, user, admin };
}

describe('CP-F05 Creación de pedidos (tabla de decisión)', () => {
  test('producto disponible + dirección + delivery válido → pedido registrado', () => {
    const { services, user } = setup();
    services.cart.add(user.id, 8, 2);
    const order = services.orders.create(user, { address: 'Av. Perú 123, Chincha', deliveryMethod: 'delivery' });
    expect(order.number).toMatch(/^PED-\d+$/);
    expect(order.status).toBe('registrado');
    expect(order.label).toBe('pendiente de pago');
    expect(services.cart.summary(user.id).items).toHaveLength(0);
  });
  test('carrito vacío → rechazado', () => {
    const { services, user } = setup();
    expect(() => services.orders.create(user, { deliveryMethod: 'recojo en tienda' })).toThrow(/vacío/);
  });
  test('delivery sin dirección → rechazado', () => {
    const { services, user } = setup();
    services.cart.add(user.id, 8, 1);
    expect(() => services.orders.create(user, { address: '  ', deliveryMethod: 'delivery' })).toThrow(/dirección/);
  });
  test('método de entrega desconocido → rechazado', () => {
    const { services, user } = setup();
    services.cart.add(user.id, 8, 1);
    expect(() => services.orders.create(user, { deliveryMethod: 'dron' })).toThrow(/no válido/);
  });
  test('recojo en tienda no exige dirección', () => {
    const { services, user } = setup();
    services.cart.add(user.id, 8, 1);
    expect(services.orders.create(user, { deliveryMethod: 'recojo en tienda' }).address).toBeNull();
  });
  test('crear el pedido descuenta el stock', () => {
    const { services, store, user } = setup();
    services.cart.add(user.id, 8, 3);
    services.orders.create(user, { deliveryMethod: 'recojo en tienda' });
    expect(store.products.find((p) => p.id === 8).stock).toBe(97);
  });
});

describe('CP-F07 Transición de estados del pedido', () => {
  function orderFor(ctx) {
    ctx.services.cart.add(ctx.user.id, 8, 1);
    return ctx.services.orders.create(ctx.user, { deliveryMethod: 'recojo en tienda' });
  }
  test('recorre registrado → pagado → enviado → entregado', async () => {
    const ctx = setup();
    const order = orderFor(ctx);
    await ctx.services.orders.pay(ctx.user, order.id, { number: '4111111111111111' });
    ctx.services.orders.changeStatus(ctx.admin, order.id, 'enviado');
    ctx.services.orders.changeStatus(ctx.admin, order.id, 'entregado');
    expect(order.history).toEqual(['registrado', 'pagado', 'enviado', 'entregado']);
  });
  test.each([
    ['registrado', 'enviado'],
    ['registrado', 'entregado']
  ])('bloquea la transición inválida %s → %s', (from, to) => {
    const ctx = setup();
    const order = orderFor(ctx);
    expect(() => ctx.services.orders.changeStatus(ctx.admin, order.id, to)).toThrow(/No se puede pasar/);
    expect(order.status).toBe(from);
  });
  test('un pedido entregado no puede anularse', async () => {
    const ctx = setup();
    const order = orderFor(ctx);
    await ctx.services.orders.pay(ctx.user, order.id, { number: '4111111111111111' });
    ctx.services.orders.changeStatus(ctx.admin, order.id, 'enviado');
    ctx.services.orders.changeStatus(ctx.admin, order.id, 'entregado');
    expect(() => ctx.services.orders.changeStatus(ctx.admin, order.id, 'anulado')).toThrow();
  });
  test('anular un pedido devuelve el stock', () => {
    const ctx = setup();
    const order = orderFor(ctx);
    ctx.services.orders.changeStatus(ctx.admin, order.id, 'anulado');
    expect(ctx.store.products.find((p) => p.id === 8).stock).toBe(100);
  });
  test('un cliente no puede cambiar estados', () => {
    const ctx = setup();
    const order = orderFor(ctx);
    expect(() => ctx.services.orders.changeStatus(ctx.user, order.id, 'anulado')).toThrow(/administrador/);
  });
  test('no se puede pagar dos veces el mismo pedido', async () => {
    const ctx = setup();
    const order = orderFor(ctx);
    await ctx.services.orders.pay(ctx.user, order.id, { number: '4111111111111111' });
    await expect(ctx.services.orders.pay(ctx.user, order.id, { number: '4111111111111111' })).rejects.toThrow(/estado pagado/);
  });
});
