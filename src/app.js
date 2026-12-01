const express = require('express');
const path = require('path');
const { AppError } = require('./errors');
const { createStore } = require('./store');
const { createAuthService } = require('./services/auth');
const { createCatalogService } = require('./services/catalog');
const { createCartService } = require('./services/cart');
const { createOrderService } = require('./services/orders');
const { createWhatsappService } = require('./services/whatsapp');
const { createChatbot } = require('./services/chatbot');
const { createReportService } = require('./services/reports');
const { createFakeGateway, createFakeWhatsappClient } = require('./gateway');

function createApp(options = {}) {
  const store = options.store || createStore();
  const gateway = options.gateway || createFakeGateway();
  const waClient = options.whatsappClient || createFakeWhatsappClient();

  const auth = createAuthService(store);
  const catalog = createCatalogService(store);
  const cart = createCartService(store, catalog);
  const whatsapp = createWhatsappService(store, waClient);
  const orders = createOrderService(store, cart, gateway, whatsapp);
  const chatbot = createChatbot(orders);
  const reports = createReportService(store);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    next();
  });
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).then(() => {}, next);
  const requireAuth = (req, res, next) => {
    try {
      const header = req.get('Authorization') || '';
      req.user = auth.authenticate(header.replace(/^Bearer\s+/i, ''));
      next();
    } catch (err) {
      next(err);
    }
  };

  app.get('/api/salud', (req, res) => res.json({ estado: 'ok' }));
  app.post('/api/clientes', wrap((req, res) => res.status(201).json(auth.register(req.body || {}))));
  app.post('/api/sesion', wrap((req, res) => res.json(auth.login(req.body || {}))));

  app.get('/api/productos', (req, res) => res.json(catalog.search(req.query.q)));
  app.get('/api/productos/:id', wrap((req, res) => res.json(catalog.get(req.params.id))));

  app.get('/api/carrito', requireAuth, (req, res) => res.json(cart.summary(req.user.id)));
  app.post('/api/carrito', requireAuth, wrap((req, res) => {
    res.json(cart.add(req.user.id, Number(req.body.productId), req.body.quantity));
  }));

  app.delete('/api/carrito/:productId', requireAuth, wrap((req, res) => {
    res.json(cart.remove(req.user.id, req.params.productId));
  }));

  app.post('/api/pedidos', requireAuth, wrap((req, res) => res.status(201).json(orders.create(req.user, req.body || {}))));
  app.get('/api/pedidos', requireAuth, (req, res) => res.json(orders.listFor(req.user)));
  app.get('/api/pedidos/:id', requireAuth, wrap((req, res) => res.json(orders.getOwned(req.user, req.params.id))));
  app.post('/api/pedidos/:id/pago', requireAuth, wrap(async (req, res) => {
    res.json(await orders.pay(req.user, req.params.id, req.body.card, req.body.phone));
  }));
  app.patch('/api/pedidos/:id/estado', requireAuth, wrap((req, res) => {
    res.json(orders.changeStatus(req.user, req.params.id, req.body.estado));
  }));

  app.post('/api/chatbot', requireAuth, (req, res) => res.json(chatbot.reply(req.user, req.body.mensaje)));
  app.get('/api/reportes/ventas', requireAuth, wrap((req, res) => {
    res.json(reports.sales(req.user, req.query.desde, req.query.hasta));
  }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppError) return res.status(err.status).json({ codigo: err.code, mensaje: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ codigo: 'JSON_INVALIDO', mensaje: 'El cuerpo no es JSON válido' });
    if (err.type === 'entity.too.large') return res.status(413).json({ codigo: 'CUERPO_EXCESIVO', mensaje: 'El cuerpo de la solicitud supera el límite permitido' });
    return res.status(500).json({ codigo: 'ERROR_INTERNO', mensaje: 'Error interno del servidor' });
  });

  return { app, store, services: { auth, catalog, cart, orders, whatsapp, chatbot, reports }, waClient };
}

module.exports = { createApp };
