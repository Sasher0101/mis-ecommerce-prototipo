// Pasarela de pago simulada. En producción se reemplaza por el proveedor real (entorno sandbox).
function createFakeGateway() {
  return {
    async charge({ amount, card }) {
      if (!card || typeof card.number !== 'string') return { status: 'rechazado' };
      if (card.number.endsWith('0000')) return { status: 'rechazado' };
      if (card.number.endsWith('9999')) return new Promise(() => {}); // no responde
      return { status: 'aprobado', amount };
    }
  };
}

function createFakeWhatsappClient() {
  const sent = [];
  return { sent, async send(phone, message) { sent.push({ phone, message }); } };
}

module.exports = { createFakeGateway, createFakeWhatsappClient };
