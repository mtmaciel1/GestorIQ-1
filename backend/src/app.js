const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger');
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productRoutes = require('./routes/productRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const userRoutes = require('./routes/userRoutes');
const { authenticate, authorize } = require('./middlewares/auth');
const { sendError } = require('./utils/http');
const { query } = require('./config/database');
const movement = require('./services/movementService');
const reports = require('./services/reportService');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
  const origin = process.env.WEB_ORIGIN;
  if (origin && req.get('origin') === origin) {
    res.vary('Origin');
    res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' });
    if (req.method === 'OPTIONS') return res.status(204).end();
  }
  next();
});
app.use(express.json({ limit: '32kb' }));

if (process.env.API_DOCS !== 'false') app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/', (req, res) => res.json({ status: 'online', project: 'GestorIQ' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/ready', async (req, res) => {
  try {
    await query("SELECT version FROM schema_migrations WHERE version = '004_catalog_and_requests.sql'").then((result) => {
      if (!result.rowCount) throw new Error('schema unavailable');
    });
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

const admin = authorize('admin');
const stockWriter = authorize('admin', 'operator');
const catalogAccess = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  return admin(req, res, next);
};

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', authRoutes);
app.use('/api/produtos', authenticate, catalogAccess, productRoutes);
app.use('/api/categorias', authenticate, catalogAccess, categoryRoutes);
app.use('/api/fornecedores', authenticate, catalogAccess, supplierRoutes);
app.use('/api/usuarios', authenticate, admin, userRoutes);
app.get('/api/movimentacoes', authenticate, async (req, res) => res.json(await movement.list(req.query)));
app.post('/api/movimentacoes', authenticate, stockWriter, async (req, res) => {
  res.status(201).json(await movement.create(req.body, req.user, req.get('Idempotency-Key')));
});
app.get('/api/relatorios/resumo', authenticate, async (req, res) => res.json(await reports.overview()));
app.get('/api/relatorios/atividade', authenticate, async (req, res) => res.json(await reports.activity(req.query)));

app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  return sendError(res, error);
});

module.exports = app;
