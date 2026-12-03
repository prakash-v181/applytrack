import './config/load-env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing from server/.env. Add your Atlas URI there, then rerun this check.');
  process.exit(1);
}

try {
  await connectDatabase();
  console.log('MongoDB connection successful.');
} catch {
  console.error('MongoDB connection failed. Check MONGODB_URI, Atlas network access, and database credentials.');
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
