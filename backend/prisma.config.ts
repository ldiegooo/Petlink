import * as path from 'node:path';
import * as dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

// Carga explícita respetando la precedencia aprobada (.env.local > .env)
dotenv.config({
  path: [
    path.resolve(__dirname, '.env.local'),
    path.resolve(__dirname, '.env'),
  ],
});

const cliDatasourceUrl =
  process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  ...(cliDatasourceUrl
    ? {
        datasource: {
          url: cliDatasourceUrl,
        },
      }
    : {}),
});
