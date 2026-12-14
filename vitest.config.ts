import { defineConfig } from 'vitest/config';

// Unit tests only: pure modules (shared/, portal/src/scripts/player-state.ts)
// and the tools/ gates. Browser e2e is out of scope for M0.
export default defineConfig({
  test: { include: ['tests/**/*.test.ts', 'tools/music/tests/**/*.test.js'] },
});
