function seedProducts() {
  const base = [
    ['Laptop Lenovo IdeaPad 15', 'Computo', 2399.9, 8],
    ['Mouse inalámbrico Logitech', 'Accesorios', 59.9, 40],
    ['Teclado mecánico Redragon', 'Accesorios', 149.0, 15],
    ['Monitor LG 24 pulgadas', 'Computo', 529.0, 6],
    ['Audífonos Bluetooth JBL', 'Audio', 189.0, 25],
    ['Parlante portátil Sony', 'Audio', 249.0, 12],
    ['Disco SSD 480 GB', 'Almacenamiento', 139.0, 30],
    ['Memoria USB 64 GB', 'Almacenamiento', 29.9, 100],
    ['Cámara web Full HD', 'Accesorios', 99.0, 18],
    ['Impresora Epson EcoTank', 'Oficina', 899.0, 4],
    ['Silla ergonómica de oficina', 'Oficina', 459.0, 5],
    ['Cable HDMI 2 m', 'Accesorios', 19.9, 0]
  ];
  return base.map(([name, category, price, stock], i) => ({ id: i + 1, name, category, price, stock }));
}

function createStore() {
  return {
    users: new Map(),
    tokens: new Map(),
    products: seedProducts(),
    carts: new Map(),
    orders: new Map(),
    outbox: [],
    failedLogins: new Map(),
    seq: { user: 1, order: 1000 }
  };
}

module.exports = { createStore };
