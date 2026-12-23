// node tests/secrets.check.mjs — avisa con lo que suele llevar claves y no con lo normal.
import assert from 'node:assert/strict';
import { risky } from '../ui/secrets.js';
for (const path of ['.env', 'api/.env.local', '.ENV', 'id_rsa', 'certs/web.pem', 'firma.p12', 'credentials.json', 'config/secrets.yml', 'service-account-prod.json', '.npmrc']) assert.ok(risky(path), path);
for (const path of ['.env.example', 'src/env.rs', 'id_rsa.pub', 'keyboard.js', 'src/key.rs', '.env/', 'docs/secrets.md', 'environment.ts']) assert.ok(!risky(path), path);
console.log('secrets: ok');
