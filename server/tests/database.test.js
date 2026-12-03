import assert from 'node:assert/strict';
import test from 'node:test';
import { connectDatabase } from '../src/config/database.js';

test('database connection stops safely when MONGODB_URI is missing', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  try {
    await assert.rejects(
      connectDatabase(),
      { message: 'MONGODB_URI is missing. Add it to server/.env.' },
    );
  } finally {
    if (previousUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = previousUri;
    }
  }
});
