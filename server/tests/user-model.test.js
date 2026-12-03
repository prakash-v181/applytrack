import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

test('User schema defines safe account fields and a unique normalized email', () => {
  assert.equal(User.schema.path('email').options.unique, true);
  assert.equal(User.schema.path('email').options.lowercase, true);
  assert.equal(User.schema.path('passwordHash').options.select, false);
  assert.equal(User.schema.path('password'), undefined);
  assert.equal(User.schema.options.timestamps, true);
});

test('User model applies name and email normalization in memory', () => {
  const user = new User({
    name: '  Sam Jobseeker  ',
    email: '  SAM@example.com  ',
    passwordHash: 'bcrypt-hash-placeholder',
  });

  assert.equal(user.name, 'Sam Jobseeker');
  assert.equal(user.email, 'sam@example.com');
});

test('User JSON serialization omits passwordHash even when it is on the document', () => {
  const user = new User({
    name: 'Sam Jobseeker',
    email: 'sam@example.com',
    passwordHash: 'bcrypt-hash-placeholder',
  });

  assert.equal(user.passwordHash, 'bcrypt-hash-placeholder');
  const serialized = JSON.parse(JSON.stringify(user));

  assert.equal(Object.hasOwn(serialized, 'passwordHash'), false);
});

test('User model validates required fields without connecting to MongoDB', async () => {
  const user = new User();

  await assert.rejects(user.validate(), mongoose.Error.ValidationError);
});

test('User model rejects malformed email addresses in memory', async () => {
  const user = new User({
    name: 'Sam Jobseeker',
    email: 'not-an-email',
    passwordHash: 'bcrypt-hash-placeholder',
  });

  await assert.rejects(user.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.email);
    return true;
  });
});
