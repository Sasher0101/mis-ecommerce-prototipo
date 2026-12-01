(function () {
  const ICONS = { Computo: '💻', Accesorios: '🖱️', Audio: '🎧', Almacenamiento: '💾', Oficina: '🪑' };
  const STEPS = ['registrado', 'pagado', 'enviado', 'entregado'];
  const state = { token: '', user: null, products: [], category: 'Todos', sort: 'nombre', mode: 'login', payOrder: null };
  const $ = (id) => document.getElementById(id);
  const money = (n) => 'S/ ' + Number(n).toFixed(2);

  async function api(path, method, body) {
    const res = await fetch(path, {
      method: method || 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.token },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.mensaje || 'Error inesperado');
    return data;
  }

  function toast(text, kind) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = text;
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function setMsg(id, text, kind) {
    const el = $(id);
    el.textContent = text;
    el.className = 'form-msg ' + (kind || '');
  }

  /* ---------- Tema ---------- */
  function applyTheme(name) {
    document.documentElement.dataset.tema = name;
    $('btn-tema').textContent = name === 'oscuro' ? '☀️' : '🌙';
    try { localStorage.setItem('tema', name); } catch { /* almacenamiento no disponible */ }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem('tema'); } catch { saved = null; }
    const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (dark ? 'oscuro' : 'claro'));
  }

  /* ---------- Catálogo ---------- */
  function stockBadge(stock) {
    if (stock === 0) return ['out', 'Agotado'];
    if (stock <= 5) return ['low', 'Quedan ' + stock];
    return ['', 'Disponible'];
  }

  function visibleProducts() {
    const list = state.products.filter((p) => state.category === 'Todos' || p.category === state.category);
    const sorters = {
      nombre: (a, b) => a.name.localeCompare(b.name),
      menor: (a, b) => a.price - b.price,
      mayor: (a, b) => b.price - a.price
    };
    return list.sort(sorters[state.sort]);
  }

  function productCard(p, index) {
    const [cls, label] = stockBadge(p.stock);
    const card = document.createElement('article');
    card.className = 'card cat-' + p.category;
    card.style.animationDelay = index * 40 + 'ms';
    card.innerHTML = '<div class="card-art"><span></span><em class="stock ' + cls + '"></em></div>' +
      '<div class="card-body"><span class="card-cat"></span><h3 class="card-name"></h3>' +
      '<div class="card-foot"><span class="price"></span><button class="add" type="button">Agregar</button></div></div>';
    card.querySelector('.card-art span').textContent = ICONS[p.category] || '🛍️';
    card.querySelector('.stock').textContent = label;
    card.querySelector('.card-cat').textContent = p.category;
    card.querySelector('.card-name').textContent = p.name;
    card.querySelector('.price').textContent = money(p.price);
    const btn = card.querySelector('.add');
    btn.disabled = p.stock === 0;
    btn.addEventListener('click', () => addToCart(p.id));
    return card;
  }

  function renderGrid() {
    const grid = $('grid');
    grid.textContent = '';
    const list = visibleProducts();
    if (!list.length) {
      const none = document.createElement('p');
      none.className = 'no-results';
      none.textContent = 'No encontramos productos con ese criterio.';
      grid.appendChild(none);
      return;
    }
    list.forEach((p, i) => grid.appendChild(productCard(p, i)));
  }

  function renderChips() {
    const cats = ['Todos'].concat([...new Set(state.products.map((p) => p.category))]);
    const box = $('chips');
    box.textContent = '';
    cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (c === state.category ? ' active' : '');
      b.textContent = c;
      b.addEventListener('click', () => { state.category = c; renderChips(); renderGrid(); });
      box.appendChild(b);
    });
  }

  async function loadProducts() {
    const q = encodeURIComponent($('buscar').value.trim());
    try {
      state.products = await api('/api/productos?q=' + q);
      $('stat-prod').textContent = state.products.length;
      renderChips();
      renderGrid();
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  function showSkeleton() {
    const grid = $('grid');
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('div');
      s.className = 'skeleton';
      grid.appendChild(s);
    }
  }

  /* ---------- Paneles ---------- */
  function openDrawer(id) {
    closeAll();
    const el = $(id);
    el.classList.add('open');
    el.inert = false;
    $('overlay').hidden = false;
  }

  function closeAll() {
    document.querySelectorAll('.drawer').forEach((d) => { d.classList.remove('open'); d.inert = true; });
    $('overlay').hidden = true;
  }

  function requireLogin() {
    if (state.token) return true;
    toast('Inicia sesión para continuar', 'err');
    $('dlg-auth').showModal();
    return false;
  }

  /* ---------- Carrito ---------- */
  function renderCart(cart) {
    const list = $('cart-items');
    list.textContent = '';
    cart.items.forEach((i) => {
      const prod = state.products.find((p) => p.id === i.productId);
      const li = document.createElement('li');
      li.className = 'cart-item cat-' + (prod ? prod.category : '');
      li.innerHTML = '<div class="mini"></div><div><div class="ci-name"></div><div class="ci-sub"></div></div><button class="rm" type="button" aria-label="Quitar">🗑️</button>';
      li.querySelector('.mini').textContent = prod ? ICONS[prod.category] : '🛍️';
      li.querySelector('.ci-name').textContent = i.name;
      li.querySelector('.ci-sub').textContent = i.quantity + ' × ' + money(i.unitPrice) + ' = ' + money(i.subtotal);
      li.querySelector('.rm').addEventListener('click', () => removeFromCart(i.productId));
      list.appendChild(li);
    });
    const count = cart.items.reduce((n, i) => n + i.quantity, 0);
    $('badge').hidden = count === 0;
    $('badge').textContent = count;
    $('cart-empty').hidden = cart.items.length > 0;
    $('cart-total').textContent = money(cart.total);
    $('btn-pedido').disabled = cart.items.length === 0;
  }

  async function refreshCart() {
    if (!state.token) return;
    renderCart(await api('/api/carrito'));
  }

  async function addToCart(productId) {
    if (!requireLogin()) return;
    try {
      renderCart(await api('/api/carrito', 'POST', { productId, quantity: 1 }));
      toast('Agregado al carrito', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  async function removeFromCart(productId) {
    try {
      renderCart(await api('/api/carrito/' + productId, 'DELETE'));
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  async function createOrder() {
    const delivery = $('entrega').value;
    try {
      const order = await api('/api/pedidos', 'POST', { deliveryMethod: delivery, address: $('direccion').value });
      renderCart({ items: [], total: 0 });
      await loadProducts();
      closeAll();
      toast('Pedido ' + order.number + ' creado', 'ok');
      openPayment(order);
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  /* ---------- Pago ---------- */
  function openPayment(order) {
    state.payOrder = order;
    $('pago-resumen').textContent = 'Pedido ' + order.number + ' · Total ' + money(order.total);
    setMsg('pago-msg', 'Tarjeta de prueba: 4111 1111 1111 1111', '');
    $('dlg-pago').showModal();
  }

  async function pay() {
    const number = $('tarjeta').value.replace(/\s/g, '');
    setMsg('pago-msg', 'Procesando…', '');
    try {
      const body = { card: { number }, phone: $('celular').value.trim() || undefined };
      const res = await api('/api/pedidos/' + state.payOrder.id + '/pago', 'POST', body);
      $('dlg-pago').close();
      const wa = res.notification && res.notification.sent ? ' Te avisamos por WhatsApp.' : '';
      toast('¡Pago aprobado!' + wa, 'ok');
      loadOrders();
    } catch (e) {
      setMsg('pago-msg', e.message, 'err');
    }
  }

  /* ---------- Pedidos ---------- */
  function orderNode(o) {
    const li = document.createElement('li');
    li.className = 'order';
    const reached = STEPS.indexOf(o.status);
    const steps = STEPS.map((s, i) => '<div class="step' + (i <= reached ? ' done' : '') + '"><i></i>' + s + '</div>').join('');
    li.innerHTML = '<div class="order-top"><b></b><span class="pill"></span></div><div class="ci-sub"></div><div class="steps">' + steps + '</div>';
    li.querySelector('b').textContent = o.number;
    li.querySelector('.pill').textContent = o.label;
    li.querySelector('.ci-sub').textContent = o.items.length + ' producto(s) · ' + money(o.total);
    if (o.status === 'registrado') {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-primary pay-link';
      b.textContent = 'Pagar ahora';
      b.addEventListener('click', () => { closeAll(); openPayment(o); });
      li.appendChild(b);
    }
    return li;
  }

  async function loadOrders() {
    if (!state.token) return;
    const list = await api('/api/pedidos');
    const ul = $('orders-list');
    ul.textContent = '';
    list.slice().reverse().forEach((o) => ul.appendChild(orderNode(o)));
    $('orders-empty').hidden = list.length > 0;
  }

  /* ---------- Cuenta ---------- */
  function setMode(mode) {
    state.mode = mode;
    $('tab-login').classList.toggle('active', mode === 'login');
    $('tab-reg').classList.toggle('active', mode === 'registro');
    $('nombre-wrap').hidden = mode === 'login';
    $('btn-auth').textContent = mode === 'login' ? 'Entrar' : 'Crear cuenta';
    setMsg('auth-msg', '', '');
  }

  async function submitAuth() {
    const email = $('correo').value.trim();
    const password = $('clave').value;
    try {
      if (state.mode === 'registro') {
        await api('/api/clientes', 'POST', { email, password, name: $('nombre').value.trim() });
        toast('Cuenta creada. Iniciando sesión…', 'ok');
      }
      const data = await api('/api/sesion', 'POST', { email, password });
      state.token = data.token;
      state.user = data.user;
      $('dlg-auth').close();
      afterLogin();
    } catch (e) {
      setMsg('auth-msg', e.message, 'err');
    }
  }

  async function afterLogin() {
    $('btn-cuenta').textContent = '👤 ' + state.user.name;
    $('btn-admin').hidden = state.user.role !== 'admin';
    toast('Hola, ' + state.user.name, 'ok');
    await refreshCart();
    await loadOrders();
  }

  function onAccount() {
    if (!state.token) { $('dlg-auth').showModal(); return; }
    state.token = '';
    state.user = null;
    $('btn-cuenta').textContent = 'Ingresar';
    $('btn-admin').hidden = true;
    renderCart({ items: [], total: 0 });
    $('orders-list').textContent = '';
    toast('Sesión cerrada');
  }

  /* ---------- Administración ---------- */
  async function loadReport() {
    try {
      const r = await api('/api/reportes/ventas?desde=' + $('desde').value + '&hasta=' + $('hasta').value);
      $('kpis').innerHTML = '<div class="kpi"><span>Pedidos pagados</span><b></b></div><div class="kpi"><span>Ventas</span><b></b></div><div class="bar"><i></i></div>';
      const values = $('kpis').querySelectorAll('b');
      values[0].textContent = r.orders;
      values[1].textContent = money(r.total);
      requestAnimationFrame(() => { $('kpis').querySelector('.bar i').style.width = Math.min(100, r.orders * 10) + '%'; });
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  async function changeStatus() {
    try {
      const o = await api('/api/pedidos/' + $('ped-id').value + '/estado', 'PATCH', { estado: $('ped-estado').value });
      setMsg('admin-msg', o.number + ' ahora está ' + o.label, 'ok');
    } catch (e) {
      setMsg('admin-msg', e.message, 'err');
    }
  }

  /* ---------- Asistente ---------- */
  function addMsg(text, who) {
    const m = document.createElement('div');
    m.className = 'msg ' + who;
    m.textContent = text;
    $('chat-log').appendChild(m);
    $('chat-log').scrollTop = $('chat-log').scrollHeight;
  }

  function openChat() {
    $('chat').hidden = false;
    if (!$('chat-log').children.length) addMsg('¡Hola! Soy el asistente de MIS. Pregúntame por el estado de tu pedido (ej. PED-1000) o por el horario.', 'bot');
    $('mensaje').focus();
  }

  async function sendChat() {
    const text = $('mensaje').value.trim();
    if (!text) return;
    if (!requireLogin()) return;
    addMsg(text, 'me');
    $('mensaje').value = '';
    try {
      const r = await api('/api/chatbot', 'POST', { mensaje: text });
      addMsg(r.answer, 'bot');
    } catch (e) {
      addMsg(e.message, 'bot');
    }
  }

  /* ---------- Eventos ---------- */
  function bindEvents() {
    let timer;
    $('buscar').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(loadProducts, 250); });
    $('orden').addEventListener('change', (e) => { state.sort = e.target.value; renderGrid(); });
    $('btn-tema').addEventListener('click', () => applyTheme(document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro'));
    $('btn-carrito').addEventListener('click', () => { if (requireLogin()) { openDrawer('cart'); refreshCart(); } });
    $('btn-pedidos').addEventListener('click', () => { if (requireLogin()) { openDrawer('orders'); loadOrders(); } });
    $('btn-admin').addEventListener('click', () => $('dlg-admin').showModal());
    $('btn-cuenta').addEventListener('click', onAccount);
    $('overlay').addEventListener('click', closeAll);
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));
    document.querySelectorAll('[data-dlg-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
    $('entrega').addEventListener('change', (e) => { $('dir-wrap').hidden = e.target.value !== 'delivery'; });
    $('btn-pedido').addEventListener('click', createOrder);
    $('tab-login').addEventListener('click', () => setMode('login'));
    $('tab-reg').addEventListener('click', () => setMode('registro'));
    $('btn-auth').addEventListener('click', submitAuth);
    $('btn-pagar').addEventListener('click', pay);
    $('btn-reporte').addEventListener('click', loadReport);
    $('btn-estado').addEventListener('click', changeStatus);
    $('chat-fab').addEventListener('click', openChat);
    $('btn-hero-chat').addEventListener('click', openChat);
    $('chat-close').addEventListener('click', () => { $('chat').hidden = true; });
    $('btn-chat').addEventListener('click', sendChat);
    $('mensaje').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  }

  function init() {
    initTheme();
    const today = new Date().toISOString().slice(0, 10);
    $('desde').value = today;
    $('hasta').value = today;
    bindEvents();
    showSkeleton();
    loadProducts();
  }

  init();
})();
