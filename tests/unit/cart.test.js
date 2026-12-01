const { createStore } = require('../../src/store');
const { createCatalogService } = require('../../src/services/catalog');
const { createCartService } = require('../../src/services/cart');

let cart;
let store;
beforeEach(() => {
  store = createStore();
  cart = createCartService(store, createCatalogService(store));
});

describe('CP-F03 Carrito: valores límite de cantidad', () => {
  // Producto 8: Memoria USB, stock 100. Producto 10: Impresora, stock 4. Producto 12: sin stock.
  test('acepta 1 unidad', () => {
    expect(cart.add(1, 8, 1).items[0].quantity).toBe(1);
  });
  test('acepta la cantidad máxima permitida (10)', () => {
    expect(cart.add(1, 8, 10).items[0].quantity).toBe(10);
  });
  test('rechaza 11 unidades (una por encima del máximo)', () => {
    expect(() => cart.add(1, 8, 11)).toThrow(/Máximo 10/);
  });
  test('rechaza 0, negativos y decimales', () => {
    [0, -1, 1.5, '2', null].forEach((q) => expect(() => cart.add(1, 8, q)).toThrow(/entero/));
  });
  test('rechaza una unidad por encima del inventario (stock 4 → pide 5)', () => {
    expect(cart.add(1, 10, 4).items[0].quantity).toBe(4);
    expect(() => cart.add(1, 10, 1)).toThrow(/disponibles/);
  });
  test('producto sin stock no se puede agregar', () => {
    expect(() => cart.add(1, 12, 1)).toThrow(/disponibles/);
  });
  test('producto inexistente', () => {
    expect(() => cart.add(1, 999, 1)).toThrow(/no existe/);
  });
  test('el máximo cuenta lo ya agregado al carrito', () => {
    cart.add(1, 8, 6);
    expect(() => cart.add(1, 8, 5)).toThrow(/Máximo 10/);
  });
  test('el total se calcula con dos decimales', () => {
    cart.add(1, 2, 3); // 59.9 x 3
    expect(cart.summary(1).total).toBe(179.7);
  });
  test('cada cliente tiene su propio carrito', () => {
    cart.add(1, 8, 2);
    expect(cart.summary(2).items).toHaveLength(0);
  });
  test('quitar una línea actualiza el total y falla si no existe', () => {
    cart.add(1, 2, 1);
    expect(cart.remove(1, 2).items).toHaveLength(0);
    expect(() => cart.remove(1, 2)).toThrow(/no está/);
  });
});
