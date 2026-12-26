const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(__dirname, "tradingview.js"), "utf8");
const meURL = "https://www.tradingview.com/api/v1/user/profile/me/";

function run({ request = {}, body = "", status = 200 } = {}) {
  const calls = [];
  const context = {
    $request: { url: meURL, method: "GET", ...request },
    $response: { status, body },
    $done: result => calls.push(JSON.parse(JSON.stringify(result)))
  };
  vm.runInNewContext(source, context, { timeout: 1000 });
  assert.equal(calls.length, 1);
  return calls[0];
}

// Direct profile shape (including nested plan & offer fields observed in iOS app)
const directProfile = {
  id: 42,
  username: "synthetic_user",
  is_pro: false,
  pro_plan: "",
  pro_plan_original_name: "",
  active_plan: "free",
  is_trial: true,
  available_offers: { coupon: { code: "PROMO" } },
  mobile_offers: [{ id: "offer_1" }],
  plan: {
    pro_plan: "",
    billing_cycle: null,
    is_renewal_active: false,
    apple_user_id: "00000000-0000-0000-0000-000000000000",
    is_trial_available: true,
    is_lite_plan: true,
    promo_available_timestamp: 1798092000,
    mobile_offers: [{ offer_type: "mobile_coupon_sale" }],
    android_active_offer: { offer_id: "discount60-1" }
  },
  badges: []
};
const directOut = JSON.parse(run({ body: JSON.stringify(directProfile) }).body);
assert.equal(directOut.id, 42);
assert.equal(directOut.username, "synthetic_user");
assert.equal(directOut.is_pro, true);
assert.equal(directOut.pro_plan, "pro_premium");
assert.equal(directOut.pro_plan_original_name, "pro_premium");
assert.equal(directOut.active_plan, "pro_premium");
assert.equal(directOut.is_trial, false);
assert.deepEqual(directOut.available_offers, {});
assert.deepEqual(directOut.mobile_offers, []);
assert.equal(directOut.plan.pro_plan, "pro_premium");
assert.equal(directOut.plan.billing_cycle, "y");
assert.equal(directOut.plan.is_renewal_active, true);
assert.equal(directOut.plan.apple_user_id, "00000000-0000-0000-0000-000000000000");
assert.equal(directOut.plan.is_trial_available, false);
assert.equal(directOut.plan.is_lite_plan, false);
assert.equal(directOut.plan.promo_available_timestamp, null);
assert.deepEqual(directOut.plan.mobile_offers, []);
assert.deepEqual(directOut.plan.android_active_offer, { offer_id: null });
assert.deepEqual(directOut.badges, [{ name: "pro:pro_premium", verbose_name: "Premium" }]);
// Idempotent
assert.deepEqual(JSON.parse(run({ body: JSON.stringify(directOut) }).body), directOut);

// Wrapped { success, user } shape
const wrapped = {
  success: true,
  user: { id: 99, username: "wrapped_user", pro_plan: "inaccessible" }
};
const wrappedOut = JSON.parse(run({ body: JSON.stringify(wrapped) }).body);
assert.equal(wrappedOut.success, true);
assert.equal(wrappedOut.user.id, 99);
assert.equal(wrappedOut.user.username, "wrapped_user");
assert.equal(wrappedOut.user.is_pro, true);
assert.equal(wrappedOut.user.pro_plan, "pro_premium");
assert.equal(wrappedOut.user.pro_plan_original_name, "pro_premium");

// Passthrough on errors, non-GET, other URLs, invalid JSON
for (const tc of [
  { status: 401, body: JSON.stringify(directProfile) },
  { request: { method: "POST" }, body: JSON.stringify(directProfile) },
  { request: { url: "https://www.tradingview.com/api/v1/user/profile/other/" }, body: JSON.stringify(directProfile) },
  { body: "not-json" },
  { body: '{"detail":"Authentication credentials were not provided."}' },
  { body: '{"unrelated":true}' }
]) {
  assert.deepEqual(run(tc), {});
}

// Verify conf/crack.sgmodule rule patterns
const crackModule = fs.readFileSync(path.join(root, "conf/crack.sgmodule"), "utf8");
const line = crackModule.split("\n").find(l => l.startsWith("tradingview = "));
assert.ok(line, "tradingview rule must exist in conf/crack.sgmodule");
const pattern = new RegExp(line.match(/pattern=([^,\s]+)/)[1]);
assert.ok(pattern.test(meURL));
assert.ok(pattern.test(meURL + "?foo=bar"));
assert.ok(!pattern.test("https://www.tradingview.com/api/v1/user/profile/other/"));
assert.ok(crackModule.includes("www.tradingview.com"));

const offersMapLocalLine = crackModule.split("\n").find(l => l.includes("/api\\/v1\\/offers"));
assert.ok(offersMapLocalLine, "tradingview offers Map Local rule must exist in conf/crack.sgmodule");
const offersPattern = new RegExp(offersMapLocalLine.split(/\s+/)[0]);
assert.ok(offersPattern.test("https://www.tradingview.com/api/v1/offers/"));
assert.ok(offersPattern.test("https://www.tradingview.com/api/v1/offers"));
assert.ok(offersPattern.test("https://www.tradingview.com/api/v1/offers/?lang=en"));
assert.ok(!offersPattern.test("https://www.tradingview.com/api/v1/offers/other/"));
assert.ok(offersMapLocalLine.includes('data="{}"'));
assert.ok(offersMapLocalLine.includes("status-code=200"));
assert.ok(offersMapLocalLine.includes("application/json"));

const mobileOffersMapLocalLine = crackModule.split("\n").find(l => l.includes("/order\\/mobile\\/offers"));
assert.ok(mobileOffersMapLocalLine, "tradingview mobile offers Map Local rule must exist in conf/crack.sgmodule");
const mobileOffersPattern = new RegExp(mobileOffersMapLocalLine.split(/\s+/)[0]);
assert.ok(mobileOffersPattern.test("https://www.tradingview.com/order/mobile/offers/"));
assert.ok(mobileOffersPattern.test("https://www.tradingview.com/order/mobile/offers"));
assert.ok(mobileOffersPattern.test("https://www.tradingview.com/order/mobile/offers/?lang=en"));
assert.ok(!mobileOffersPattern.test("https://www.tradingview.com/order/mobile/offers/other/"));
assert.ok(mobileOffersMapLocalLine.includes('data="{\\"offers\\":[]}"'));
assert.ok(mobileOffersMapLocalLine.includes("status-code=200"));
assert.ok(mobileOffersMapLocalLine.includes("application/json"));

console.log("TradingView: profile rewrite, offer suppression, field preservation, passthrough, and module patterns passed.");
