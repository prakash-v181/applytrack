import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

const serverEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));

dotenv.config({ path: serverEnvFile });
