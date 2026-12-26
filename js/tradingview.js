// TradingView client-side profile plan rewrite and offer suppression without hardcoded account data.
(function () {
  var request = typeof $request === "object" && $request ? $request : {};
  var url = typeof request.url === "string" ? request.url : "";
  var method = String(request.method || "GET").toUpperCase();

  var PROFILE_RE = /^https:\/\/www\.tradingview\.com\/api\/v1\/user\/profile\/me\/?(?:\?[^#]*)?$/;
  var AUTH_RE = /^https:\/\/www\.tradingview\.com\/accounts\/(?:complete\/[^\/?#]+|signin)\/?(?:\?[^#]*)?$/;
  var WEB_OFFERS_RE = /^https:\/\/www\.tradingview\.com\/api\/v1\/offers\/?(?:\?[^#]*)?$/;
  var MOBILE_OFFERS_RE = /^https:\/\/www\.tradingview\.com\/order\/mobile\/offers\/?(?:\?[^#]*)?$/;

  var isProfile = method === "GET" && PROFILE_RE.test(url);
  var isAuth = method === "POST" && AUTH_RE.test(url);
  var isWebOffers = method === "GET" && WEB_OFFERS_RE.test(url);
  var isMobileOffers = method === "GET" && MOBILE_OFFERS_RE.test(url);

  if (!isProfile && !isAuth && !isWebOffers && !isMobileOffers) {
    return $done({});
  }
  if (typeof $response !== "object" || !$response) {
    return $done({});
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function is2xx(status) {
    return !status || /^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status));
  }

  function buildNoCacheJsonHeaders(rawHeaders) {
    var headers = {};
    if (isObject(rawHeaders)) {
      Object.keys(rawHeaders).forEach(function (key) {
        if (!/^(?:content-length|content-encoding|content-type|cache-control|expires|etag)$/i.test(key)) {
          headers[key] = rawHeaders[key];
        }
      });
    }
    headers["Content-Type"] = "application/json; charset=utf-8";
    headers["Cache-Control"] = "no-store";
    return headers;
  }

  var status = $response.status || $response.statusCode;
  if (!is2xx(status)) {
    return $done({});
  }

  if (isWebOffers) {
    return $done({
      headers: buildNoCacheJsonHeaders($response.headers),
      body: "{}"
    });
  }

  if (isMobileOffers) {
    return $done({
      headers: buildNoCacheJsonHeaders($response.headers),
      body: '{"offers":[]}'
    });
  }

  if (typeof $response.body !== "string") {
    return $done({});
  }

  try {
    var body = JSON.parse($response.body);
    if (!isObject(body) || body.error || body.detail) {
      return $done({});
    }

    var target = isObject(body.user) ? body.user : (isProfile ? body : null);
    if (!isObject(target)) {
      return $done({});
    }
    if (
      !hasOwn(target, "id") &&
      !hasOwn(target, "username") &&
      !hasOwn(target, "pro_plan") &&
      !hasOwn(target, "is_pro")
    ) {
      return $done({});
    }

    var planName = "pro_premium_expert";
    var nowSec = Math.floor(Date.now() / 1000);
    var defaultExpireOn = Math.max(1879991937, nowSec + 3 * 365 * 24 * 3600);

    target.is_pro = true;
    target.pro_plan = planName;
    target.pro_plan_original_name = planName;
    if (hasOwn(target, "active_plan")) {
      target.active_plan = planName;
    }
    if (hasOwn(target, "is_trial")) {
      target.is_trial = false;
    }
    if (isObject(target.available_offers)) {
      target.available_offers = {};
    }
    if (Array.isArray(target.mobile_offers)) {
      target.mobile_offers = [];
    }
    if (isObject(target.plan)) {
      var plan = target.plan;
      plan.pro_plan = planName;
      plan.is_renewal_active = true;
      if (hasOwn(plan, "is_renewal_paused")) {
        plan.is_renewal_paused = false;
      }
      if (hasOwn(plan, "is_grace_period")) {
        plan.is_grace_period = false;
      }
      if (hasOwn(plan, "is_hold_period")) {
        plan.is_hold_period = false;
      }
      if (hasOwn(plan, "platform_product_id") && !plan.platform_product_id) {
        plan.platform_product_id = "com.tradingview.pro.premium.annually";
      }
      if (hasOwn(plan, "is_trial_available")) {
        plan.is_trial_available = false;
      }
      if (hasOwn(plan, "is_lite_plan")) {
        plan.is_lite_plan = false;
      }
      if (hasOwn(plan, "merchant") && !plan.merchant) {
        plan.merchant = "apple";
      }
      if (hasOwn(plan, "next_pro_plan")) {
        plan.next_pro_plan = planName;
      }
      if (hasOwn(plan, "billing_cycle")) {
        plan.billing_cycle = "y";
      }
      if (hasOwn(plan, "next_billing_cycle")) {
        plan.next_billing_cycle = "y";
      }
      if (hasOwn(plan, "subscription_id") && !plan.subscription_id) {
        plan.subscription_id = "90000000000000";
      }
      if (hasOwn(plan, "is_payments_banned")) {
        plan.is_payments_banned = false;
      }
      if (hasOwn(plan, "promo_available_timestamp")) {
        plan.promo_available_timestamp = null;
      }
      if (hasOwn(plan, "pro_plan_expire_on")) {
        var existingExpire = Number(plan.pro_plan_expire_on);
        if (!Number.isFinite(existingExpire) || existingExpire <= nowSec) {
          plan.pro_plan_expire_on = defaultExpireOn;
        }
      }
      if (hasOwn(plan, "mobile_offers")) {
        plan.mobile_offers = [];
      }
      if (isObject(plan.android_active_offer) && hasOwn(plan.android_active_offer, "offer_id")) {
        plan.android_active_offer.offer_id = null;
      }
    }
    if (Array.isArray(target.badges)) {
      var badgeName = "pro:" + planName;
      var hasUltimateBadge = target.badges.some(function (badge) {
        return isObject(badge) && badge.name === badgeName;
      });
      if (!hasUltimateBadge) {
        target.badges.push({ name: badgeName, verbose_name: "Ultimate" });
      }
    }

    return $done({ body: JSON.stringify(body) });
  } catch (_) {
    return $done({});
  }
})();
