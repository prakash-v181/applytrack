import './config/load-env.js';
import { assertJwtSecret } from './config/jwt.js';
import app from './app.js';
import { connectDatabase } from './config/database.js';
import RateLimit from './models/RateLimit.js';
import Application from './models/Application.js';

const port = Number(process.env.PORT) || 5000;

try {
  assertJwtSecret();
} catch {
  console.error('ApplyTrack cannot start: JWT_SECRET must be set to at least 32 bytes of cryptographically random data.');
  process.exit(1);
}

try {
  await connectDatabase();
  await RateLimit.createIndexes();
  await Application.createIndexes();
  app.listen(port, '0.0.0.0', () => {
    console.log(`ApplyTrack API listening on http://localhost:${port}`);
  });
} catch {
  console.error('ApplyTrack could not start because MongoDB or shared rate-limit storage could not be initialized. Check the database connection and index permissions.');
  process.exit(1);
}
