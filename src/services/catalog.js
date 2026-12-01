const { AppError } = require('../errors');

function createCatalogService(store) {
  function list() {
    return store.products;
  }

  function search(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return store.products;
    return store.products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }

  function get(id) {
    const product = store.products.find((p) => p.id === Number(id));
    if (!product) throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto no existe');
    return product;
  }

  return { list, search, get };
}

module.exports = { createCatalogService };
