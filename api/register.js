'use strict';

const db = require('../lib/db');
const { send, sendServerError } = require('../lib/http');
const { validateRegistration, maskMobile, ValidationError } = require('../lib/validate');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
    return send(res, 415, { error: 'Content-Type must be application/json.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); }
    catch { return send(res, 400, { error: 'Invalid JSON.' }); }
  }

  if (body && typeof body === 'object' && JSON.stringify(body).length > 4096) {
    return send(res, 413, { error: 'Request is too large.' });
  }

  /* Hidden "website" field: humans leave it empty, simple bots fill it. */
  if (body && typeof body === 'object' && body.website) {
    return send(res, 201, { ok: true, message: 'Registration saved successfully.' });
  }

  let data;
  try {
    data = validateRegistration(body);
  } catch (error) {
    if (error instanceof ValidationError) {
      return send(res, 400, { error: error.message, field: error.field });
    }
    return sendServerError(res, error, 'Could not read your registration.');
  }

  try {
    const result = await db.query(
      `INSERT INTO picnic_registrations
         (emp_id, full_name, mobile, gender, route, pickup, food, shift, travel_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, created_at`,
      [data.empId, data.name, data.mobile, data.gender, data.route,
       data.pickup, data.food, data.shift, data.days]
    );

    const row = result.rows[0];

    return send(res, 201, {
      ok: true,
      message: 'Registration saved successfully.',
      registration: {
        id: String(row.id),
        time: row.created_at,
        empId: data.empId,
        name: data.name,
        mobile: maskMobile(data.mobile),
        gender: data.gender,
        route: data.route,
        pickup: data.pickup,
        food: data.food,
        shift: data.shift,
        days: data.days
      }
    });
  } catch (error) {
    if (error.code === '23505') {
      return send(res, 409, {
        error: 'This Employee ID is already registered.',
        field: 'empId'
      });
    }
    return sendServerError(res, error, 'Could not save your registration. Please try again.');
  }
};
