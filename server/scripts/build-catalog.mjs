// Copies names and prices out of the website's catalogue (frontend/assets/js/data.js) into src/catalog.json,
// so the API never trusts a price sent by a browser. Run `npm run catalog` after changing a price,
// a batch or a coupon. `npm test` fails if the two are out of step.
import vm from "node:vm";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FRONT = fileURLToPath(new URL("../../frontend/assets/js/", import.meta.url));
export const CATALOG_FILE = fileURLToPath(new URL("../src/catalog.json", import.meta.url));

export function buildCatalog() {
  // In a browser `window.SR` is also the global `SR`; here the sandbox itself plays the window
  const window = { console }; window.window = window; const box = vm.createContext(window);
  vm.runInContext(readFileSync(FRONT + "data.js", "utf8"), box);
  const SR = window.SR, pick = (x, extra = {}) => ({ id: x.id, title: x.title, price: x.price || 0, mrp: x.mrp || x.price || 0, ...extra });
  const coupons = (readFileSync(FRONT + "ui.js", "utf8").match(/SR\.defaultCoupons = (\[.*?\]);/) || [])[1];
  if (!coupons) throw new Error("SR.defaultCoupons not found in ui.js");
  return {
    course: Object.fromEntries(SR.courses.filter((c) => c.published !== false).map((c) => [c.id, pick(c)])),
    training: Object.fromEntries(SR.trainings.map((t) => [t.id, pick(t, { closed: !!t.closed, seats: t.seats, taken: t.taken })])),
    cert: Object.fromEntries(SR.certifications.filter((c) => c.published !== false).map((c) => [c.id, pick(c)])),
    path: Object.fromEntries(SR.paths.map((p) => [p.id, pick(p, { parts: [...p.courses.map((x) => ["courses", x]), ...p.trainings.map((x) => ["trainings", x]), ...p.certs.map((x) => ["certs", x])] })])),
    coupons: vm.runInNewContext(coupons).filter((c) => c.active).map((c) => ({ code: c.code, pct: c.pct, label: c.note || c.code }))
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = buildCatalog(); writeFileSync(CATALOG_FILE, JSON.stringify(c, null, 1) + "\n");
  console.log(`catalog.json: ${Object.keys(c.course).length} courses, ${Object.keys(c.training).length} batches, ${Object.keys(c.cert).length} certifications, ${Object.keys(c.path).length} paths, ${c.coupons.length} coupons`);
}
