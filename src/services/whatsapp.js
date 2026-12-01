function buildOrderMessage(order) {
  return `Hola. Tu pedido ${order.number} fue confirmado. Total: S/ ${order.total.toFixed(2)}. Gracias por tu compra.`;
}

function createWhatsappService(store, client) {
  async function notifyOrder(order, phone) {
    const message = buildOrderMessage(order);
    try {
      await client.send(phone, message);
      return { sent: true, message };
    } catch {
      store.outbox.push({ phone, message, attempts: 1 });
      return { sent: false, queued: true, message };
    }
  }

  async function retryOutbox() {
    const pending = store.outbox.splice(0);
    for (const item of pending) {
      try {
        await client.send(item.phone, item.message);
      } catch {
        store.outbox.push({ ...item, attempts: item.attempts + 1 });
      }
    }
    return { pending: store.outbox.length };
  }

  return { notifyOrder, retryOutbox };
}

module.exports = { createWhatsappService, buildOrderMessage };
