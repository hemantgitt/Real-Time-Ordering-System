import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { menu } from "../src/lib/menu";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  for (const [i, m] of menu.entries()) {
    const data = {
      category: m.category,
      name: m.name,
      description: m.description,
      price: m.price,
      veg: m.veg,
      image: m.image,
      prepMinutes: m.prepMinutes,
      spice: m.spice,
      isPopular: !!m.isPopular,
      sortOrder: i,
    };
    await db.menuItem.upsert({ where: { id: m.id }, update: data, create: { id: m.id, ...data } });
  }
  console.log(`Seeded ${menu.length} menu items`);

  // Tables 1..12. Existing tokens are never changed, so printed QR codes keep working.
  const TABLE_COUNT = 12;
  for (let n = 1; n <= TABLE_COUNT; n++) {
    const token = `t-${randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
    await db.table.upsert({ where: { id: n }, update: {}, create: { id: n, token } });
  }
  console.log(`Tables ready: 1..${TABLE_COUNT}`);
}

main().finally(() => db.$disconnect());
