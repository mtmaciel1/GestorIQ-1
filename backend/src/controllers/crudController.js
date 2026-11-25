const { parseId } = require('../utils/http');

function createCrudController(service, label, create = (req) => service.create(req.body)) {
  const id = (req) => parseId(req.params.id, `ID de ${label}`);
  return {
    list: async (req, res) => res.json(await service.list(req.query)),
    getById: async (req, res) => res.json(await service.getById(id(req))),
    create: async (req, res) => res.status(201).json(await create(req)),
    update: async (req, res) => res.json(await service.update(id(req), req.body)),
    remove: async (req, res) => {
      await service.remove(id(req));
      res.status(204).end();
    },
  };
}

module.exports = { createCrudController };
