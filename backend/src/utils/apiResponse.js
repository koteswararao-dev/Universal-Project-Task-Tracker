/**
 * Standardized API response helpers.
 */
const success = (res, data = null, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, message, data });

const created = (res, data = null, message = 'Created') =>
  success(res, data, message, 201);

const paginated = (res, { rows, count }, page, limit, message = 'Success') =>
  res.status(200).json({
    success: true,
    message,
    data: rows,
    pagination: {
      total: count,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(count / limit) || 0,
    },
  });

const fail = (res, message = 'Request failed', status = 400, errors = null) =>
  res.status(status).json({ success: false, message, errors });

module.exports = { success, created, paginated, fail };
