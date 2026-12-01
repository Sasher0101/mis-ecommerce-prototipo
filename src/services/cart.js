const { AppError } = require('../errors');
const { MAX_QTY_PER_ITEM, isPositiveInt } = require('../validators');

function createCartService(store, catalog) {
  function getCart(userId) {
    if (!store.carts.has(userId)) store.carts.set(userId, []);
    return store.carts.get(userId);
  }

  function add(userId, productId, quantity) {
    if (!isPositiveInt(quantity)) {
      throw new AppError(400, 'CANTIDAD_INVALIDA', 'La cantidad debe ser un entero mayor que cero');
    }
    const product = catalog.get(productId);
    const cart = getCart(userId);
    const line = cart.find((l) => l.productId === product.id);
    const total = quantity + (line ? line.quantity : 0);
    if (total > MAX_QTY_PER_ITEM) {
      throw new AppError(400, 'CANTIDAD_MAXIMA', `Máximo ${MAX_QTY_PER_ITEM} unidades por producto`);
    }
    if (total > product.stock) {
      throw new AppError(409, 'STOCK_INSUFICIENTE', `Solo hay ${product.stock} unidades disponibles`);
    }
    if (line) line.quantity = total;
    else cart.push({ productId: product.id, quantity });
    return summary(userId);
  }

  function summary(userId) {
    const items = getCart(userId).map((l) => {
      const p = catalog.get(l.productId);
      return { productId: p.id, name: p.name, unitPrice: p.price, quantity: l.quantity, subtotal: round(p.price * l.quantity) };
    });
    return { items, total: round(items.reduce((s, i) => s + i.subtotal, 0)) };
  }

  function remove(userId, productId) {
    const cart = getCart(userId);
    const index = cart.findIndex((l) => l.productId === Number(productId));
    if (index === -1) throw new AppError(404, 'LINEA_NO_ENCONTRADA', 'El producto no está en el carrito');
    cart.splice(index, 1);
    return summary(userId);
  }

  function clear(userId) {
    store.carts.set(userId, []);
  }

  return { add, remove, summary, clear };
}

function round(n) {
  return Math.round(n * 100) / 100;
}

module.exports = { createCartService };
