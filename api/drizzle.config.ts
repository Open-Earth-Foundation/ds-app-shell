import { defineConfig } from 'drizzle-kit';

// The shell API's own database (the App Registry). See env.example.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://ds_shell:ds_shell@localhost:5433/ds_shell' },
});
