import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { globals: true, testTimeout: 60_000, include: ['{lib,scripts}/**/*.test.{ts,js}'] },
  resolve: { alias: { '@': import.meta.dirname } }
});
