import assert from 'node:assert/strict';
import test from 'node:test';
import { TEST_DATABASE_NAME, validateTestDatabaseUri } from '../src/config/testDatabaseUri.js';

test('test URI validation accepts MongoDB URIs explicitly targeting applytrack_test', () => {
  assert.equal(TEST_DATABASE_NAME, 'applytrack_test');
  assert.equal(
    validateTestDatabaseUri('mongodb+srv://cluster.example.net/applytrack_test?retryWrites=true'),
    'mongodb+srv://cluster.example.net/applytrack_test?retryWrites=true',
  );
  assert.equal(
    validateTestDatabaseUri('mongodb://localhost:27017/applytrack_test'),
    'mongodb://localhost:27017/applytrack_test',
  );
});

test('test URI validation rejects a missing URI with a clear message', () => {
  assert.throws(() => validateTestDatabaseUri(undefined), /MONGODB_TEST_URI.*applytrack_test/);
  assert.throws(() => validateTestDatabaseUri(''), /MONGODB_TEST_URI.*applytrack_test/);
});

test('test URI validation rejects URIs targeting the application or another database', () => {
  assert.throws(() => validateTestDatabaseUri('mongodb://localhost:27017/applytrack'), /applytrack_test/);
  assert.throws(() => validateTestDatabaseUri('mongodb://localhost:27017/'), /applytrack_test/);
});

test('test URI validation rejects non-MongoDB schemes and conflicting dbName options', () => {
  assert.throws(() => validateTestDatabaseUri('https://example.test/applytrack_test'), /applytrack_test/);
  assert.throws(
    () => validateTestDatabaseUri('mongodb://localhost:27017/applytrack_test?dbName=applytrack'),
    /applytrack_test/,
  );
  assert.throws(
    () => validateTestDatabaseUri('mongodb://localhost:27017/applytrack_test?dbName=applytrack_test&DBNAME=applytrack_test'),
    /applytrack_test/,
  );
});
