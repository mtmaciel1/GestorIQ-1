const { createCrudService } = require('./crudService');
const { text } = require('../utils/validation');

module.exports = createCrudService({
  table: 'categorias',
  fields: ['nome', 'descricao'],
  rules: { nome: (v) => text(v, 'Nome', 120), descricao: (v) => text(v, 'Descrição', 4000, true) },
  required: ['nome'],
  extra: '(SELECT count(*)::int FROM produtos WHERE categoria_id = categorias.id) AS total_produtos',
  sorts: { nome: 'nome' },
});
