'use strict';

const crypto = require('crypto');

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(status).json(payload);
}

/* Turns database problems into messages a person can act on. */
function sendServerError(res, error, fallback) {
  if (error && error.code === 'DB_NOT_CONFIGURED') {
    console.error('[setup] ' + error.message);
    return send(res, 503, {
      error: 'The database is not connected yet. The site owner needs to finish setup.',
      code: 'DB_NOT_CONFIGURED'
    });
  }
  console.error('[server]', error);
  return send(res, 500, { error: fallback });
}

/* Constant-time comparison of the organizer key. */
function isOrganizer(req) {
  const configured = process.env.ADMIN_API_KEY;
  if (!configured) return false;

  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return false;

  const hash = value => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(hash(configured), hash(header.slice(7)));
}

module.exports = { send, sendServerError, isOrganizer };
