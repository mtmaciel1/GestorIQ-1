const { Router } = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const limitAuth = require('../middlewares/rateLimit');

const router = Router();
router.post(['/login', '/auth/login'], limitAuth, authController.login);
router.post('/auth/register', limitAuth, authController.register);
router.get('/auth/me', authenticate, (req, res) => res.json(req.user));

module.exports = router;
