export const TEST_DATABASE_NAME = 'applytrack_test';

export function validateTestDatabaseUri(uri) {
  if (typeof uri !== 'string' || uri.trim() === '') {
    throw new Error('MongoDB integration tests require MONGODB_TEST_URI targeting /applytrack_test.');
  }

  let parsedUri;
  let databaseName;
  try {
    parsedUri = new URL(uri);
    databaseName = decodeURIComponent(parsedUri.pathname.slice(1));
  } catch {
    throw new Error('MONGODB_TEST_URI must be a valid MongoDB URI targeting /applytrack_test.');
  }

  const isMongoUri = parsedUri.protocol === 'mongodb:' || parsedUri.protocol === 'mongodb+srv:';
  const queryDatabaseNames = [...parsedUri.searchParams.entries()]
    .filter(([name]) => name.toLowerCase() === 'dbname')
    .map(([, value]) => value);

  if (
    !isMongoUri
    || !parsedUri.hostname
    || databaseName !== TEST_DATABASE_NAME
    || queryDatabaseNames.some((name) => name !== TEST_DATABASE_NAME)
    || queryDatabaseNames.length > 1
  ) {
    throw new Error('MONGODB_TEST_URI must explicitly target only the applytrack_test database.');
  }

  return uri;
}
