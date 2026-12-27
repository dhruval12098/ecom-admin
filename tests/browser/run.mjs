// Builds this app against the practice shop and runs the browser tests.
//   npm run test:browser                          build and run everything
//   npm run test:browser -- --no-build orders     use the last build, only files with "orders" in the name
import { spawnSync } from 'node:child_process';

const API_PORT = 3201;
const APP_PORT = 3200;
const args = process.argv.slice(2);
const env = {
  ...process.env,
  API_PORT: String(API_PORT),
  APP_PORT: String(APP_PORT),
  NEXT_DIST_DIR: '.next-test',
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_API_BASE_URL: `http://localhost:${API_PORT}`,
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${API_PORT + 1}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'practice',
  NEXT_PUBLIC_SITE_URL: `http://localhost:${APP_PORT}`
};
const run = (file, ...rest) => {
  const { status } = spawnSync(process.execPath, [file, ...rest], { stdio: 'inherit', env });
  if (status) process.exit(status);
};

if (!args.includes('--no-build')) run('node_modules/next/dist/bin/next', 'build');
run('node_modules/@playwright/test/cli.js', 'test', ...args.filter((arg) => arg !== '--no-build'));
