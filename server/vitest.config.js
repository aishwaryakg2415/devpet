import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test', MONGO_URI: 'memory', GITHUB_CLIENT_ID: 'test-client', GITHUB_CLIENT_SECRET: 'test-secret' },
    setupFiles: ['./tests/setup.js'],
    // Each file boots its own in-memory MongoDB; run them one at a time.
    fileParallelism: false,
    // First run downloads the mongod binary, which can take a while.
    hookTimeout: 120_000,
  },
});
