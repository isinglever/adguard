const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(__dirname, "tradingview.js"), "utf8");
const meURL = "https://www.tradingview.com/api/v1/user/profile/me/";
const webOffersURL = "https://www.tradingview.com/api/v1/offers/";
const mobileOffersURL = "https://www.tradingview.com/order/mobile/offers/";
const authCompleteURL = "https://www.tradingview.com/accounts/complete/android-jwt/";

function run({ request = {}, response = {}, body = "", status = 200 } = {}) {
  const calls = [];
  const context = {
    $request: { url: meURL, method: "GET", ...request },
    $response: { status, body, ...response },
    $done: result => calls.push(JSON.parse(JSON.stringify(result)))
  };
  vm.runInNewContext(source, context, { timeout: 1000 });
  assert.equal(calls.length, 1);
  return calls[0];
}

// Direct profile shape (including full nested plan & offer fields observed in iOS app)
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
    is_renewal_active: false,
    is_renewal_paused: true,
    is_grace_period: true,
    is_hold_period: true,
    apple_user_id: "00000000-0000-0000-0000-000000000000",
    platform_product_id: null,
    is_trial_available: true,
    is_lite_plan: true,
    merchant: null,
    next_pro_plan: null,
    billing_cycle: null,
    next_billing_cycle: null,
    subscription_id: null,
    is_payments_banned: false,
    promo_available_timestamp: 1798092000,
    pro_plan_activated: null,
    pro_plan_expire_on: null,
    mobile_offers: [{ offer_type: "mobile_coupon_sale" }],
    android_active_offer: { offer_id: "discount60-1" }
  },
  badges: []
};
const directOut = JSON.parse(run({ body: JSON.stringify(directProfile) }).body);
assert.equal(directOut.id, 42);
assert.equal(directOut.username, "synthetic_user");
assert.equal(directOut.is_pro, true);
assert.equal(directOut.pro_plan, "pro_premium_expert");
assert.equal(directOut.pro_plan_original_name, "pro_premium_expert");
assert.equal(directOut.active_plan, "pro_premium_expert");
assert.equal(directOut.is_trial, false);
assert.deepEqual(directOut.available_offers, {});
assert.deepEqual(directOut.mobile_offers, []);
assert.equal(directOut.plan.pro_plan, "pro_premium_expert");
assert.equal(directOut.plan.is_renewal_active, true);
assert.equal(directOut.plan.is_renewal_paused, false);
assert.equal(directOut.plan.is_grace_period, false);
assert.equal(directOut.plan.is_hold_period, false);
assert.equal(directOut.plan.apple_user_id, "00000000-0000-0000-0000-000000000000");
assert.equal(directOut.plan.platform_product_id, "com.tradingview.pro.premium.annually");
assert.equal(directOut.plan.is_trial_available, false);
assert.equal(directOut.plan.is_lite_plan, false);
assert.equal(directOut.plan.merchant, "apple");
assert.equal(directOut.plan.next_pro_plan, "pro_premium_expert");
assert.equal(directOut.plan.billing_cycle, "y");
assert.equal(directOut.plan.next_billing_cycle, "y");
assert.equal(directOut.plan.subscription_id, "90000000000000");
assert.equal(directOut.plan.promo_available_timestamp, null);
assert.equal(typeof directOut.plan.pro_plan_expire_on, "number");
assert.ok(directOut.plan.pro_plan_expire_on > Math.floor(Date.now() / 1000) + 365 * 24 * 3600);
assert.deepEqual(directOut.plan.mobile_offers, []);
assert.deepEqual(directOut.plan.android_active_offer, { offer_id: null });
assert.deepEqual(directOut.badges, [{ name: "pro:pro_premium_expert", verbose_name: "Ultimate" }]);
// Idempotent
assert.deepEqual(JSON.parse(run({ body: JSON.stringify(directOut) }).body), directOut);

// Login response (/accounts/complete/android-jwt/) shape
const loginResp = {
  is_new: false,
  user: {
    id: 99,
    username: "wrapped_user",
    pro_plan: "",
    badges: [],
    plan: {
      pro_plan: "",
      is_renewal_active: false,
      merchant: null,
      platform_product_id: null,
      billing_cycle: null,
      next_pro_plan: null,
      next_billing_cycle: null,
      subscription_id: null,
      pro_plan_expire_on: null
    }
  }
};
const loginOut = JSON.parse(
  run({ request: { url: authCompleteURL, method: "POST" }, body: JSON.stringify(loginResp) }).body
);
assert.equal(loginOut.is_new, false);
assert.equal(loginOut.user.id, 99);
assert.equal(loginOut.user.username, "wrapped_user");
assert.equal(loginOut.user.is_pro, true);
assert.equal(loginOut.user.pro_plan, "pro_premium_expert");
assert.equal(loginOut.user.plan.pro_plan, "pro_premium_expert");
assert.equal(loginOut.user.plan.merchant, "apple");
assert.equal(loginOut.user.plan.billing_cycle, "y");
assert.ok(loginOut.user.plan.pro_plan_expire_on > Math.floor(Date.now() / 1000));

// Web offers endpoint (/api/v1/offers/)
const webOffersOut = run({
  request: { url: webOffersURL, method: "GET" },
  response: {
    headers: {
      "content-type": "application/json",
      "content-encoding": "gzip",
      "content-length": "1352",
      "cache-control": "max-age=600",
      "x-custom": "keep"
    }
  },
  body: '{"coupon":{"code":"LOCKPRICEFOREVER2026"}}'
});
assert.equal(webOffersOut.body, "{}");
assert.equal(webOffersOut.headers["Cache-Control"], "no-store");
assert.equal(webOffersOut.headers["Content-Type"], "application/json; charset=utf-8");
assert.equal(webOffersOut.headers["x-custom"], "keep");
assert.equal(webOffersOut.headers["content-encoding"], undefined);
assert.equal(webOffersOut.headers["content-length"], undefined);

// Mobile offers endpoint (/order/mobile/offers/)
const mobileOffersOut = run({
  request: { url: mobileOffersURL, method: "GET" },
  response: {
    headers: {
      "content-type": "application/json",
      "cache-control": "max-age=10800"
    }
  },
  body: '{"offers":[{"offer_type":"mobile_coupon_sale"}]}'
});
assert.equal(mobileOffersOut.body, '{"offers":[]}');
assert.equal(mobileOffersOut.headers["Cache-Control"], "no-store");
assert.equal(mobileOffersOut.headers["cache-control"], undefined);

// Passthrough on errors, non-matching methods/URLs, invalid JSON
for (const tc of [
  { status: 401, body: JSON.stringify(directProfile) },
  { request: { method: "POST" }, body: JSON.stringify(directProfile) },
  { request: { url: "https://www.tradingview.com/api/v1/user/profile/other/" }, body: JSON.stringify(directProfile) },
  { request: { url: webOffersURL, method: "POST" }, body: "{}" },
  { request: { url: mobileOffersURL, method: "POST" }, body: '{"offers":[]}' },
  { request: { url: authCompleteURL, method: "GET" }, body: JSON.stringify(loginResp) },
  { body: "not-json" },
  { body: '{"detail":"Authentication credentials were not provided."}' },
  { body: '{"unrelated":true}' }
]) {
  assert.deepEqual(run(tc), {});
}

// Verify conf/crack.sgmodule uses script (not Map Local) for TradingView
const crackModule = fs.readFileSync(path.join(root, "conf/crack.sgmodule"), "utf8");
assert.ok(!crackModule.includes("tradingview.com/api/v1/offers") && !crackModule.includes("tradingview\\.com\\/api\\/v1\\/offers"));
assert.ok(!crackModule.includes("tradingview\\.com\\/order\\/mobile\\/offers"));

const line = crackModule.split("\n").find(l => l.startsWith("tradingview = "));
assert.ok(line, "tradingview rule must exist in conf/crack.sgmodule");
const pattern = new RegExp(line.match(/pattern=([^,\s]+)/)[1]);
assert.ok(pattern.test(meURL));
assert.ok(pattern.test(meURL + "?foo=bar"));
assert.ok(pattern.test(webOffersURL));
assert.ok(pattern.test("https://www.tradingview.com/api/v1/offers"));
assert.ok(pattern.test(webOffersURL + "?lang=en"));
assert.ok(pattern.test(mobileOffersURL));
assert.ok(pattern.test("https://www.tradingview.com/order/mobile/offers"));
assert.ok(pattern.test(mobileOffersURL + "?lang=en"));
assert.ok(pattern.test(authCompleteURL));
assert.ok(pattern.test("https://www.tradingview.com/accounts/signin/"));
assert.ok(!pattern.test("https://www.tradingview.com/api/v1/user/profile/other/"));
assert.ok(!pattern.test("https://www.tradingview.com/api/v1/offers/other/"));
assert.ok(!pattern.test("https://www.tradingview.com/order/mobile/offers/other/"));
assert.ok(crackModule.includes("www.tradingview.com"));

console.log("TradingView: profile/login rewrite, web+mobile offer suppression, passthrough, and module script pattern passed.");
