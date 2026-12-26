// TradingView client-side profile plan rewrite without hardcoded account data.
(function () {
  var request = typeof $request === "object" && $request ? $request : {};
  var url = typeof request.url === "string" ? request.url : "";
  var method = String(request.method || "GET").toUpperCase();
  if (method !== "GET" || !/^https:\/\/www\.tradingview\.com\/api\/v1\/user\/profile\/me\/?(?:\?[^#]*)?$/.test(url)) {
    return $done({});
  }
  if (typeof $response !== "object" || !$response || typeof $response.body !== "string") {
    return $done({});
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  try {
    var status = $response.status || $response.statusCode;
    if (status && !/^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status))) {
      return $done({});
    }
    var body = JSON.parse($response.body);
    if (!isObject(body) || body.error || body.detail) {
      return $done({});
    }

    var target = isObject(body.user) ? body.user : body;
    if (
      !Object.prototype.hasOwnProperty.call(target, "id") &&
      !Object.prototype.hasOwnProperty.call(target, "username") &&
      !Object.prototype.hasOwnProperty.call(target, "pro_plan") &&
      !Object.prototype.hasOwnProperty.call(target, "is_pro")
    ) {
      return $done({});
    }

    target.is_pro = true;
    target.pro_plan = "pro_premium";
    target.pro_plan_original_name = "pro_premium";
    if (Object.prototype.hasOwnProperty.call(target, "active_plan")) {
      target.active_plan = "pro_premium";
    }
    if (Object.prototype.hasOwnProperty.call(target, "is_trial")) {
      target.is_trial = false;
    }
    if (isObject(target.available_offers)) {
      target.available_offers = {};
    }
    if (Array.isArray(target.mobile_offers)) {
      target.mobile_offers = [];
    }
    if (isObject(target.plan)) {
      if (Object.prototype.hasOwnProperty.call(target.plan, "pro_plan")) {
        target.plan.pro_plan = "pro_premium";
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "billing_cycle")) {
        target.plan.billing_cycle = "y";
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "is_renewal_active")) {
        target.plan.is_renewal_active = true;
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "is_trial_available")) {
        target.plan.is_trial_available = false;
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "is_lite_plan")) {
        target.plan.is_lite_plan = false;
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "promo_available_timestamp")) {
        target.plan.promo_available_timestamp = null;
      }
      if (Object.prototype.hasOwnProperty.call(target.plan, "mobile_offers")) {
        target.plan.mobile_offers = [];
      }
      if (
        isObject(target.plan.android_active_offer) &&
        Object.prototype.hasOwnProperty.call(target.plan.android_active_offer, "offer_id")
      ) {
        target.plan.android_active_offer.offer_id = null;
      }
    }
    if (Array.isArray(target.badges)) {
      var hasPremiumBadge = target.badges.some(function (badge) {
        return isObject(badge) && badge.name === "pro:pro_premium";
      });
      if (!hasPremiumBadge) {
        target.badges.push({ name: "pro:pro_premium", verbose_name: "Premium" });
      }
    }

    return $done({ body: JSON.stringify(body) });
  } catch (_) {
    return $done({});
  }
})();
