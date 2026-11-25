const authService = require('../services/authService');

module.exports = {
  login: async (req, res) => res.json(await authService.login(req.body)),
  register: async (req, res) => res.status(201).json(await authService.register(req.body)),
};
