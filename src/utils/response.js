// src/utils/response.js

const success = (res, data = null, message = 'Success', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data })

const created = (res, data, message = 'Created') =>
  success(res, data, message, 201)

const error = (res, message = 'Server error', statusCode = 500) =>
  res.status(statusCode).json({ success: false, message })

const notFound = (res, message = 'Not found') =>
  error(res, message, 404)

const forbidden = (res, message = 'Forbidden') =>
  error(res, message, 403)

const unauthorized = (res, message = 'Unauthorized') =>
  error(res, message, 401)

const badRequest = (res, message = 'Bad request') =>
  error(res, message, 400)

const paginated = (res, data, { page, limit, total }) =>
  res.json({
    success: true,
    data,
    pagination: {
      page:       Number(page),
      limit:      Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasMore:    page * limit < total,
    },
  })

module.exports = { success, created, error, notFound, forbidden, unauthorized, badRequest, paginated }
