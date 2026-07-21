/**
 * Pagination & query helpers.
 */
const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const getSort = (query, allowed = ['created_at'], defaultSort = 'created_at') => {
  const sortBy = allowed.includes(query.sortBy) ? query.sortBy : defaultSort;
  const sortOrder = String(query.sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  return [[sortBy, sortOrder]];
};

module.exports = { getPagination, getSort };
