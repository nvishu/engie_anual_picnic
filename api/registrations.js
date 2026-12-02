'use strict';

const db = require('../lib/db');
const { send, sendServerError, isOrganizer } = require('../lib/http');
const { maskMobile } = require('../lib/validate');

/*
 * GET /api/registrations
 *   - Everyone: the live list, with mobile numbers masked (98•••••210).
 *   - Organizers (Authorization: Bearer <ADMIN_API_KEY>): full mobile numbers.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const hasAuthHeader = Boolean(req.headers.authorization);
  const organizer = isOrganizer(req);

  if (hasAuthHeader && !organizer) {
    return send(res, 401, {
      error: process.env.ADMIN_API_KEY
        ? 'Invalid organizer key.'
        : 'Organizer access is not enabled (ADMIN_API_KEY is not set).'
    });
  }

  try {
    const result = await db.query(`
      SELECT id, created_at AS time, emp_id AS "empId", full_name AS name,
             mobile, gender, route, pickup, food, shift, travel_days AS days
      FROM picnic_registrations
      ORDER BY created_at DESC, id DESC
      LIMIT 5000
    `);

    const registrations = result.rows.map(row => ({
      ...row,
      id: String(row.id),
      mobile: organizer ? row.mobile : maskMobile(row.mobile)
    }));

    return send(res, 200, {
      ok: true,
      admin: organizer,
      total: registrations.length,
      registrations
    });
  } catch (error) {
    return sendServerError(res, error, 'Could not load registrations.');
  }
};
