import dotenv from "dotenv";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

dotenv.config({ path: path.join(__dirname, "../../.env") });

const datasourceUrl = process.env["DATABASE_URL"];

if (!datasourceUrl) {
  throw new Error("DATABASE_URL is required for Prisma client initialization");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg(new Pool({ connectionString: datasourceUrl })),
});

// Explicitly annotate the exported client so model delegates (e.g. records)
// are visible to TypeScript across all repository/service files.
export const prismaClient: PrismaClient = prisma;
