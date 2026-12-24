// Names and prices, copied from the website's catalogue by `npm run catalog`. The API takes prices from here only.
import { readFileSync } from "node:fs";
import { ApiError } from "../middleware/errors.js";

export const loadCatalog = () => JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
export const KIND = { course: "courses", training: "trainings", cert: "certs" };
export const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");

export function findItem(catalog, type, ref) {
  const item = Object.hasOwn(catalog, type) && type !== "coupons" && typeof ref === "string" && Object.hasOwn(catalog[type], ref) ? catalog[type][ref] : null;
  if (!item) throw new ApiError(404, "no_item", "We couldn't find that program.");
  return item;
}
// What buying this item gives: one program, or every program in a path
export const partsOf = (type, item) => (type === "path" ? item.parts : [[KIND[type], item.id]]);

// Same sums as the checkout page: a % coupon, or ₹500 off orders of ₹2,000 or more with a friend's referral code
export async function priceOf({ catalog, store, user, item, coupon }) {
  const sub = item.price, code = String(coupon || "").trim().toUpperCase().slice(0, 30);
  let disc = 0, label = "";
  if (code) {
    const no = (m) => { const e = new ApiError(400, "bad_coupon", m); e.field = "coupon"; return e; };
    if (/^REF-[A-Z]+\d{4}$/.test(code)) {
      if (user.refCode === code) throw no("You can't use your own referral code.");
      if (!(await store.users.findOne({ refCode: code }))) throw no(`“${code}” isn't a valid code. Check the spelling and try again.`);
      disc = sub >= 2000 ? Math.min(500, sub) : 0; label = "Referral discount";
    } else {
      const c = catalog.coupons.find((x) => x.code === code);
      if (!c) throw no(`“${code}” isn't a valid code. Check the spelling and try again.`);
      disc = Math.round(sub * c.pct / 100); label = c.label;
    }
  }
  const total = sub - disc;
  return { sub, disc, total, gst: Math.round(total - total / 1.18), coupon: code, label };
}
