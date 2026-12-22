import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

const database = new PGlite()

try {
  await database.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;")
  const migration = await readFile(
    new URL("../supabase/migrations/20261221191500_fix_stock_ip_validation_compatibility.sql", import.meta.url),
    "utf8",
  )
  await database.exec(migration)

  const { rows } = await database.query(`
    SELECT
      public.stock_ip_is_valid('192.0.2.10') AS ipv4,
      public.stock_ip_is_valid('2001:db8::10') AS ipv6,
      public.stock_ip_is_valid('192.0.2.0/24') AS cidr,
      public.stock_ip_is_valid('not-an-ip') AS invalid,
      public.pg_input_is_valid('not-an-ip', 'inet') AS compatibility_invalid,
      public.pg_input_is_valid('192.0.2.10', 'text') AS unsupported_type
  `)

  assert.deepEqual(rows[0], {
    ipv4: true,
    ipv6: true,
    cidr: false,
    invalid: false,
    compatibility_invalid: false,
    unsupported_type: false,
  })
  console.log("Stock IP migration validation passed.")
} finally {
  await database.close()
}
