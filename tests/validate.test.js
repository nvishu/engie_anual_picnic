'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRegistration, normalizeMobile, maskMobile, ValidationError } = require('../lib/validate');

const good = {
  empId: 'E12345', name: 'Asha Verma', mobile: '9876543210', gender: 'Female',
  route: 'North', pickup: 'City Mall Circle', food: 'Veg', shift: 'General', days: 'Mon – Fri'
};

test('accepts a valid registration', () => {
  assert.deepEqual(validateRegistration(good), good);
});

test('normalizes +91 / spaces in mobile numbers', () => {
  assert.equal(normalizeMobile('+91 98765 43210'), '9876543210');
  assert.equal(normalizeMobile('09876543210'), '9876543210');
});

test('rejects bad mobile numbers', () => {
  assert.throws(() => validateRegistration({ ...good, mobile: '1234567890' }), ValidationError);
  assert.throws(() => validateRegistration({ ...good, mobile: '98765' }), ValidationError);
});

test('rejects pickup that does not belong to the route', () => {
  assert.throws(() => validateRegistration({ ...good, pickup: 'Greenfield Society' }), ValidationError);
});

test('rejects unknown dropdown values and missing fields', () => {
  assert.throws(() => validateRegistration({ ...good, food: 'Vegan' }), ValidationError);
  assert.throws(() => validateRegistration({ ...good, name: '' }), ValidationError);
  assert.throws(() => validateRegistration(null), ValidationError);
});

test('rejects non-text names and odd employee IDs', () => {
  assert.throws(() => validateRegistration({ ...good, name: '=HYPERLINK("x")' }), ValidationError);
  assert.throws(() => validateRegistration({ ...good, empId: '<script>' }), ValidationError);
});

test('masks mobile numbers for the public list', () => {
  assert.equal(maskMobile('9876543210'), '98•••••210');
});
