const { Router } = require('express');
const supplierController = require('../controllers/supplierController');
const supplierService = require('../services/supplierService');
const { parseId } = require('../utils/http');

const router = Router();
router.get('/', supplierController.list);
router.get('/:id', supplierController.getById);
router.get('/:id/produtos', async (req, res) => res.json(await supplierService.listProducts(parseId(req.params.id))));
router.post('/', supplierController.create);
router.put('/:id', supplierController.update);
router.delete('/:id', supplierController.remove);

module.exports = router;
