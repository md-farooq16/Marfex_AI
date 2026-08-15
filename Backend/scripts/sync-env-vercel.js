import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

const envPath = path.resolve('.env');
const envConfig = dotenv.parse(fs.readFileSync(envPath));

// Additional production config
envConfig.CLIENT_URL = 'https://marfex-ai-frontend.vercel.app';
envConfig.BACKEND_URL = 'https://marfex-ai-backend.vercel.app';
envConfig.NODE_ENV = 'production';

console.log('Syncing environment variables to Vercel Backend...');

for (const [key, value] of Object.entries(envConfig)) {
  if (!key || !value) continue;
  for (const env of ['production', 'preview', 'development']) {
    try {
      const escapedVal = value.replace(/"/g, '\\"');
      execSync(`npx -y vercel env add ${key} ${env} --value "${escapedVal}" --yes --force`, {
        stdio: 'ignore',
      });
    } catch (err) {
      console.error(`✖ Failed to sync ${key} for ${env}`);
    }
  }
  console.log(`✔ Synced: ${key}`);
}

console.log('All environment variables synced to Vercel!');
