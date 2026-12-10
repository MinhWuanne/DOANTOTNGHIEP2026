import "dotenv/config";
import { defineConfig } from "prisma/config";

const host = process.env.DB_HOST ?? "localhost";
const port = Number(process.env.DB_PORT ?? 3306);
const user = encodeURIComponent(process.env.DB_USER ?? "root");
const password = encodeURIComponent(process.env.DB_PASSWORD ?? "");
const database = encodeURIComponent(process.env.DB_NAME ?? "ecommerce_platform");
const url = process.env.DATABASE_URL ?? `mysql://${user}:${password}@${host}:${port}/${database}`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url,
  },
});
