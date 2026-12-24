import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations use the session-mode (direct) connection.
    // Not required to generate the client, so a build without database variables still works.
    url: process.env.DIRECT_URL ?? "",
  },
});
