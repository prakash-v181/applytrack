import assert from 'node:assert/strict';
import test from 'node:test';
import { validateRegistrationInput } from '../src/validators/registration.js';

const validInput = {
  name: '  Sam Jobseeker  ',
  email: '  SAM@example.com  ',
  password: 'correct horse battery',
};

test('registration validation trims the name and normalizes email', () => {
  const result = validateRegistrationInput(validInput);

  assert.equal(result.isValid, true);
  assert.deepEqual(result.value, {
    name: 'Sam Jobseeker',
    email: 'sam@example.com',
    password: validInput.password,
  });
});

test('registration validation rejects missing or non-object input', () => {
  for (const input of [null, [], 'not an object']) {
    const result = validateRegistrationInput(input);
    assert.equal(result.isValid, false);
    assert.ok(result.errors.body);
  }
});

test('registration validation rejects invalid name and email values', () => {
  const result = validateRegistrationInput({
    name: '   ',
    email: 'bad-email',
    password: validInput.password,
  });

  assert.equal(result.isValid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.email);
});

test('registration validation accepts a password exactly 12 characters long', () => {
  const result = validateRegistrationInput({ ...validInput, password: 'a'.repeat(12) });

  assert.equal(result.isValid, true);
  assert.equal(result.value.password, 'a'.repeat(12));
});

test('registration validation rejects passwords shorter than 12 characters', () => {
  const result = validateRegistrationInput({ ...validInput, password: 'a'.repeat(11) });

  assert.equal(result.isValid, false);
  assert.match(result.errors.password, /at least 12 characters/);
});

test('registration validation accepts exactly 72 UTF-8 bytes with multibyte characters', () => {
  const password = '😀'.repeat(18);
  assert.equal(Buffer.byteLength(password, 'utf8'), 72);

  const result = validateRegistrationInput({ ...validInput, password });

  assert.equal(result.isValid, true);
  assert.equal(result.value.password, password);
});

test('registration validation rejects more than 72 UTF-8 bytes with multibyte characters', () => {
  const result = validateRegistrationInput({ ...validInput, password: '😀'.repeat(19) });
  assert.equal(Buffer.byteLength('😀'.repeat(19), 'utf8'), 76);

  assert.equal(result.isValid, false);
  assert.match(result.errors.password, /72 UTF-8 bytes/);
});

test('registration validation preserves password whitespace exactly', () => {
  const password = '  leading and trailing  ';
  const result = validateRegistrationInput({
    ...validInput,
    password,
  });

  assert.equal(result.isValid, true);
  assert.equal(result.value.password, password);
});

test('registration validation rejects unexpected fields such as passwordHash', () => {
  const result = validateRegistrationInput({ ...validInput, passwordHash: 'not accepted' });

  assert.equal(result.isValid, false);
  assert.match(result.errors.body, /Only name, email, and password/);
  assert.equal(result.value, undefined);
});
