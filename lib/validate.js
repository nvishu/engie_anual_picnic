'use strict';

/*
 * Server-side validation. The browser checks too, but only this
 * code is trusted. Every dropdown value is checked against
 * public/js/config.js so nobody can POST made-up options.
 */

const CONFIG = require('../public/js/config.js');

class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

const clean = value =>
  String(value)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')   // control characters / newlines
    .replace(/\s+/g, ' ')
    .trim();

function requireText(input, field, label) {
  if (typeof input[field] !== 'string' || !clean(input[field])) {
    throw new ValidationError(`${label} is required.`, field);
  }
  return clean(input[field]);
}

/* Accepts 9876543210, +91 98765 43210, 098765-43210 → 9876543210 */
function normalizeMobile(raw) {
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function validateRegistration(input, config = CONFIG) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Invalid registration data.');
  }

  const empId = requireText(input, 'empId', 'Employee ID');
  if (!/^[A-Za-z0-9][A-Za-z0-9._\/-]{1,29}$/.test(empId)) {
    throw new ValidationError(
      'Employee ID must be 2–30 characters (letters, numbers, . _ - /).',
      'empId'
    );
  }

  const name = requireText(input, 'name', 'Full name');
  if (name.length < 2 || name.length > 80 || !/^\p{L}[\p{L}\p{M} .'’-]*$/u.test(name)) {
    throw new ValidationError(
      'Enter your full name using letters only (2–80 characters).',
      'name'
    );
  }

  const mobile = normalizeMobile(requireText(input, 'mobile', 'Mobile number'));
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    throw new ValidationError('Enter a valid 10-digit mobile number.', 'mobile');
  }

  const pick = (field, label, allowed) => {
    const value = requireText(input, field, label);
    if (!allowed.includes(value)) {
      throw new ValidationError(`Select a valid ${label.toLowerCase()}.`, field);
    }
    return value;
  };

  const gender = pick('gender', 'Gender', config.gender);
  const route = pick('route', 'Route', config.routes);
  const pickup = pick('pickup', 'Pickup location', config.pickupsByRoute[route] || []);
  const food = pick('food', 'Food preference', config.food);
  const shift = pick('shift', config.extra1.label, config.extra1.options);
  const days = pick('days', config.extra2.label, config.extra2.options);

  return { empId, name, mobile, gender, route, pickup, food, shift, days };
}

/* 98•••••210 — what the public table is allowed to show. */
function maskMobile(mobile) {
  const text = String(mobile || '');
  return text.length === 10 ? `${text.slice(0, 2)}•••••${text.slice(7)}` : '••••••••••';
}

module.exports = { validateRegistration, normalizeMobile, maskMobile, ValidationError };
