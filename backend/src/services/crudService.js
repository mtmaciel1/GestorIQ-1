const { query } = require('../config/database');
const { failure, parseId } = require('../utils/http');
const { page, text, validate } = require('../utils/validation');

function createCrudService({ table, fields, rules, required, search = ['nome'], filters = {}, extra = '', sorts = {} }) {
  const columns = ['id', ...fields, 'created_at', 'updated_at'].join(', ');
  const select = extra ? `${columns}, ${extra}` : columns;

  async function list(filter = {}) {
    const conditions = [];
    const values = [];
    const parameter = (value) => '$' + values.push(value);
    if (filter.q !== undefined && filter.q !== '') {
      const term = text(filter.q, 'Busca', 160).replace(/[\\%_]/g, '\\$&');
      const pattern = parameter('%' + term + '%');
      conditions.push('(' + search.map((field) => `${field} ILIKE ${pattern}`).join(' OR ') + ')');
    }
    for (const [key, condition] of Object.entries(filters)) {
      if (filter[key] !== undefined) conditions.push(condition(filter[key], parameter));
    }
    const sort = filter.sort ?? 'id';
    const direction = filter.direction ?? 'asc';
    if ((sort !== 'id' && !Object.hasOwn(sorts, sort)) || !['asc', 'desc'].includes(direction)) {
      throw failure(400, 'Ordenação inválida.');
    }

    const order = sort === 'id' ? 'id' : sorts[sort];
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const pagination = page(filter);
    const sql = `FROM ${table}${where}`;
    const ordered = `ORDER BY ${order} ${direction}, id`;
    if (!pagination) return (await query(`SELECT ${select} ${sql} ${ordered}`, values)).rows;

    const count = await query(`SELECT count(*)::int AS total ${sql}`, values);
    const result = await query(`SELECT ${select} ${sql} ${ordered} LIMIT ${parameter(pagination.limit)} OFFSET ${parameter(pagination.offset)}`, values);
    return { items: result.rows, page: pagination.page, limit: pagination.limit, total: count.rows[0].total };
  }

  async function getById(id, run = query) {
    const result = await run(`SELECT ${select} FROM ${table} WHERE id = $1`, [id]);
    if (!result.rowCount) throw failure(404, 'Registro não encontrado.');
    return result.rows[0];
  }

  async function create(payload, run = query) {
    return save(null, validate(payload, rules, required), run);
  }

  async function update(id, payload, run = query) {
    return save(parseId(id), validate(payload, rules), run);
  }

  async function save(id, data, run) {
    const names = Object.keys(data);
    if (!names.length) throw failure(400, 'Nenhum campo válido informado.');
    const values = Object.values(data);
    const parameters = names.map((_, index) => '$' + (index + 1));
    const statement = id === null
      ? `INSERT INTO ${table} (${names.join(', ')}) VALUES (${parameters.join(', ')})`
      : `UPDATE ${table} SET ${names.map((field, index) => `${field} = ${parameters[index]}`).join(', ')},
          updated_at = CURRENT_TIMESTAMP WHERE id = $${values.push(id)}`;
    const result = await run(`${statement} RETURNING ${columns}`, values);
    if (!result.rowCount) throw failure(404, 'Registro não encontrado.');
    return result.rows[0];
  }

  async function remove(id, run = query) {
    if (!(await run(`DELETE FROM ${table} WHERE id = $1`, [id])).rowCount) throw failure(404, 'Registro não encontrado.');
  }

  return { list, getById, create, update, remove };
}

module.exports = { createCrudService };
