const productService = require('../services/productService');
const { createCrudController } = require('./crudController');
const { parseId } = require('../utils/http');
const { body } = require('../utils/validation');

const crud = createCrudController(productService, 'produto', (req) => productService.create(req.body, req.user));
const productId = (req) => parseId(req.params.id, 'Produto');

module.exports = {
  listProducts: crud.list,
  getProductById: crud.getById,
  createProduct: crud.create,
  updateProduct: crud.update,
  deleteProduct: crud.remove,
  listSuppliers: async (req, res) => res.json(await productService.listSuppliers(productId(req))),
  addSupplier: async (req, res) => {
    const supplier = parseId(body(req.body).fornecedor_id, 'Fornecedor');
    res.status(201).json(await productService.addSupplier(productId(req), supplier));
  },
  removeSupplier: async (req, res) => {
    await productService.removeSupplier(productId(req), parseId(req.params.fornecedor_id, 'Fornecedor'));
    res.status(204).end();
  },
};
