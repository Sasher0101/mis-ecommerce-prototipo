const { AppError } = require('../errors');

const TRANSITIONS = {
  registrado: ['pagado', 'anulado'],
  pagado: ['enviado', 'anulado'],
  enviado: ['entregado'],
  entregado: [],
  anulado: []
};
const DELIVERY_METHODS = ['recojo en tienda', 'delivery'];
const PAID_STATES = ['pagado', 'enviado', 'entregado'];
const PAYMENT_TIMEOUT_MS = 2000;

function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('TIMEOUT')), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function createOrderService(store, cart, gateway, whatsapp) {
  function create(user, { address, deliveryMethod }) {
    const { items, total } = cart.summary(user.id);
    if (!items.length) throw new AppError(400, 'CARRITO_VACIO', 'El carrito está vacío');
    if (!DELIVERY_METHODS.includes(deliveryMethod)) {
      throw new AppError(400, 'ENTREGA_INVALIDA', 'Método de entrega no válido');
    }
    if (deliveryMethod === 'delivery' && !String(address || '').trim()) {
      throw new AppError(400, 'DIRECCION_REQUERIDA', 'El delivery requiere una dirección completa');
    }
    for (const item of items) {
      const product = store.products.find((p) => p.id === item.productId);
      if (item.quantity > product.stock) {
        throw new AppError(409, 'STOCK_INSUFICIENTE', `Sin stock suficiente de ${product.name}`);
      }
    }
    items.forEach((item) => {
      store.products.find((p) => p.id === item.productId).stock -= item.quantity;
    });
    const order = {
      id: store.seq.order++,
      number: `PED-${store.seq.order - 1}`,
      userId: user.id,
      items,
      total,
      address: address || null,
      deliveryMethod,
      status: 'registrado',
      label: 'pendiente de pago',
      createdAt: new Date().toISOString(),
      history: ['registrado']
    };
    store.orders.set(order.id, order);
    cart.clear(user.id);
    return order;
  }

  function getOwned(user, id) {
    const order = store.orders.get(Number(id));
    if (!order) throw new AppError(404, 'PEDIDO_NO_ENCONTRADO', 'El pedido no existe');
    if (order.userId !== user.id && user.role !== 'admin') {
      throw new AppError(403, 'ACCESO_DENEGADO', 'No puedes ver pedidos de otro cliente');
    }
    return order;
  }

  function listFor(user) {
    return [...store.orders.values()].filter((o) => o.userId === user.id);
  }

  function transition(order, next) {
    if (!(TRANSITIONS[order.status] || []).includes(next)) {
      throw new AppError(409, 'TRANSICION_INVALIDA', `No se puede pasar de ${order.status} a ${next}`);
    }
    if (next === 'anulado') {
      order.items.forEach((item) => {
        store.products.find((p) => p.id === item.productId).stock += item.quantity;
      });
    }
    order.status = next;
    order.label = next;
    order.history.push(next);
    return order;
  }

  function changeStatus(user, id, next) {
    if (user.role !== 'admin') throw new AppError(403, 'ACCESO_DENEGADO', 'Solo el administrador cambia estados');
    return transition(getOwned(user, id), next);
  }

  async function pay(user, id, card, phone) {
    const order = getOwned(user, id);
    if (order.status !== 'registrado') {
      throw new AppError(409, 'PEDIDO_NO_PAGABLE', `El pedido está en estado ${order.status}`);
    }
    let result;
    try {
      result = await withTimeout(gateway.charge({ amount: order.total, card }), PAYMENT_TIMEOUT_MS);
    } catch {
      throw new AppError(503, 'PASARELA_NO_DISPONIBLE', 'El servicio de pago no responde; el pedido se conserva y puedes reintentar');
    }
    if (result.status !== 'aprobado') {
      throw new AppError(402, 'PAGO_RECHAZADO', 'El pago fue rechazado; el pedido sigue pendiente de pago');
    }
    transition(order, 'pagado');
    const notification = phone ? await whatsapp.notifyOrder(order, phone) : { sent: false };
    return { order, notification };
  }

  return { create, getOwned, listFor, changeStatus, pay, PAID_STATES };
}

module.exports = { createOrderService, TRANSITIONS, PAID_STATES, DELIVERY_METHODS };
