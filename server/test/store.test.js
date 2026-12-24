import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryStore } from "../src/store/memory.js";
import { storeChecks } from "./store-checks.js";
import { buildCatalog, CATALOG_FILE } from "../scripts/build-catalog.mjs";
import { readFileSync } from "node:fs";

for (const [name, fn] of Object.entries(storeChecks(assert))) test("store: " + name, () => fn(memoryStore()));

test("stored values can't be changed from outside the store", async () => {
  const s = memoryStore(), doc = { id: "u1", email: "a@x.in", tags: ["a"] };
  await s.users.insert(doc); doc.tags.push("b"); const got = await s.users.findOne({ id: "u1" }); got.email = "hacked";
  assert.deepEqual((await s.users.findOne({ id: "u1" })).tags, ["a"]); assert.equal((await s.users.findOne({ id: "u1" })).email, "a@x.in");
});

test("catalog.json matches the website's prices (run `npm run catalog` if this fails)", () => {
  assert.deepEqual(JSON.parse(readFileSync(CATALOG_FILE, "utf8")), JSON.parse(JSON.stringify(buildCatalog())));
});
