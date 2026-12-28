// TRACE-219: runs the real contact route against the real database of the isolated local
// stack, with a stand-in email provider (tests/integration/contact-route.db.test.ts). Reads
// the local stack's address and keys from the CLI and passes them to the test process only;
// nothing is printed. Refuses any address that is not this machine. Run only against a
// disposable local database (CI: the lifecycle job's stack). Fictional data; nothing is sent.
import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const cli = process.env.SUPABASE_CLI || "node_modules/.bin/supabase";
const local = JSON.parse(execFileSync(cli, ["status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
assert.equal(local.API_URL, "http://127.0.0.1:55421", "requires the isolated local Mercurius API");
assert.ok(local.SERVICE_ROLE_KEY, "the local stack reports no service key");

const result = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--config", "vitest.integration.config.mts"], {
  stdio: "inherit",
  env: {
    ...process.env,
    CONTACT_ROUTE_DB_CONTAINER: process.env.CONTACT_ROUTE_DB_CONTAINER ?? "supabase_db_vugqqyemuptlvcieihww",
    NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: local.ANON_KEY ?? "",
    SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
    // Stand-ins: the test answers every request to the email provider itself.
    RESEND_API_KEY: "synthetic-email-key-not-real",
    RESEND_FROM_EMAIL: "Synthetic <synthetic@example.test>",
    OWNER_NOTIFICATION_EMAIL: "owner@example.test",
    VERCEL: "",
  },
});
process.exit(result.status ?? 1);
