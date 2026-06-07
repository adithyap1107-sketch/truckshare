// middleware/errorHandler.js
function notFound(req, res, next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    hint:  'Check the API reference in README.md',
  });
}

function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.message);

  // SQLite unique constraint
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'A record with this value already exists.' });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid token.' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token has expired. Please log in again.' });
  }

  const status = err.status || err.statusCode || 500;
  return res.status(status).json({
    error: status === 500 ? 'Internal server error.' : err.message,
  });
}

module.exports = { notFound, errorHandler };
