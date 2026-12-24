-- Written to be safe to re-run (an earlier attempt stopped half-way).

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "ipHash" TEXT;

CREATE TABLE IF NOT EXISTS "Table" (
    "id" INTEGER NOT NULL,
    "token" TEXT NOT NULL,

    CONSTRAINT "Table_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Table_token_key" ON "Table"("token");
CREATE INDEX IF NOT EXISTS "Order_ipHash_createdAt_idx" ON "Order"("ipHash", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_table_createdAt_idx" ON "Order"("table", "createdAt");

-- Orders placed before this migration already reference table numbers: give those tables a token first.
INSERT INTO "Table" ("id", "token")
SELECT DISTINCT "table", 't-' || substr(md5(random()::text || "table"::text), 1, 8) FROM "Order"
ON CONFLICT ("id") DO NOTHING;

DO $$ BEGIN
  ALTER TABLE "Order" ADD CONSTRAINT "Order_table_fkey" FOREIGN KEY ("table") REFERENCES "Table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Same as the other tables: no direct access with the public anon key.
ALTER TABLE "Table" ENABLE ROW LEVEL SECURITY;
