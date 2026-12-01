const ORDER_RE = /PED-\d{4,}/i;

function createChatbot(orders) {
  function reply(user, text) {
    const message = String(text || '').trim();
    if (!message) return { answer: 'Escribe tu consulta, por favor.', handoff: false };
    const match = message.match(ORDER_RE);
    if (match) {
      const found = [...orders.listFor(user)].find((o) => o.number === match[0].toUpperCase());
      if (!found) {
        return { answer: 'No encontré ese pedido en tu cuenta. Te derivo a un asesor.', handoff: true };
      }
      return { answer: `Tu pedido ${found.number} está ${found.label}.`, handoff: false };
    }
    if (/horario|atenci[oó]n/i.test(message)) {
      return { answer: 'Atendemos de lunes a sábado, de 9:00 a 18:00.', handoff: false };
    }
    return { answer: 'No tengo esa información. Te derivo a un asesor.', handoff: true };
  }
  return { reply };
}

module.exports = { createChatbot };
