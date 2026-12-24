// Generated entry point: node tools/build-revenuecat-router.js
// One RevenueCat owner for Surge; app handlers are bundled locally at build time.
// Legacy source: /*__LEGACY_META__*/
(function () {
  var request = typeof $request === "object" && $request ? $request : {};
  var headers = request.headers || {};
  var isResponse = typeof $response !== "undefined";
  var completed = false;
  function finish(result) {
    if (!completed) {
      completed = true;
      $done(result);
    }
  }
  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // Fast exit on non-2xx or empty responses before scanning headers or tables.
  if (isResponse) {
    var status = $response && ($response.status || $response.statusCode);
    if (status && !/^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status))) return finish({});
    if (!$response || typeof $response.body !== "string" || !$response.body) return finish({});
  }

  var match = /^https:\/\/api\.(?:revenuecat|rc-backup)\.com\/v1\/(subscribers\/[^/?#]+(?:\/(?:offerings|attributes))?\/?|receipts|product_entitlement_mapping)(?:\?[^#]*)?$/.exec(request.url || "");
  var method = String(request.method || "GET").toUpperCase();
  if (!match || (match[1] === "receipts" ? method !== "POST" : method !== "GET")) return finish({});
  if (isResponse && (match[1] === "product_entitlement_mapping" || /\/(?:offerings|attributes)\/?$/.test(match[1]))) return finish({});

  // Extract bundle id and User-Agent in a single pass without array allocations.
  var bundle = "";
  var ua = "";
  for (var k in headers) {
    if (!Object.prototype.hasOwnProperty.call(headers, k)) continue;
    var lk = k.toLowerCase();
    if (lk === "x-client-bundle-id" && !bundle) bundle = String(headers[k]);
    else if (lk === "user-agent" && !ua) ua = String(headers[k]);
  }

  var handler = null;
  var legacyEntry = null;
  if (bundle === "com.wellocution.iosapp") handler = runBoldVoice;
  else if (bundle === "com.mindcompany.spark") handler = runSpark;
  else if (bundle === "com.planblabs.drops" || bundle.indexOf("com.planblabs.drops.") === 0) handler = runDrops;
  else if (ua.indexOf("BoldVoice/") === 0) handler = bundle ? null : runBoldVoice;
  else if (ua.indexOf("Spark/") === 0) handler = bundle ? null : runSpark;
  else if (ua.indexOf("Drops/") === 0) handler = bundle ? null : runDrops;
  else if (ua === "Elevate" || ua.indexOf("Elevate/") === 0) handler = runElevate;
  else if (ua) {
    legacyEntry = matchLegacy(ua);
  }

  // An unknown app must never fall through to the legacy script's generic grant.
  if (!handler && !legacyEntry) return finish({});

  if (!isResponse) {
    var cleanHeaders = Object.assign({}, headers);
    for (var hk in cleanHeaders) {
      if (Object.prototype.hasOwnProperty.call(cleanHeaders, hk) && /^(?:x-revenuecat-etag|if-none-match|if-modified-since)$/i.test(hk)) {
        delete cleanHeaders[hk];
      }
    }
    return finish({ headers: cleanHeaders });
  }

  try {
    var body = JSON.parse($response.body);
    if (!record(body) || !record(body.subscriber) || !record(body.subscriber.entitlements) || !record(body.subscriber.subscriptions)) return finish({});
    if (legacyEntry) return finish({ body: JSON.stringify(applyLegacy(body, legacyEntry)) });
    // Older handlers read only these two header spellings.
    var normalized = Object.assign({}, request, { headers: Object.assign({}, headers, { "User-Agent": ua, "user-agent": ua }) });
    handler(normalized, $response, finish);
  } catch (_) {
    finish({});
  }

  function applyLegacy(obj, entry) {
    var key = entry[0];
    var productId = entry[1] || "com.ddgksf2013.premium.yearly";
    var sub = {
      is_sandbox: false,
      ownership_type: "PURCHASED",
      billing_issues_detected_at: null,
      period_type: "normal",
      expires_date: "2099-12-18T01:04:17Z",
      grace_period_expires_date: null,
      unsubscribe_detected_at: null,
      original_purchase_date: "2022-09-08T01:04:18Z",
      purchase_date: "2022-09-08T01:04:17Z",
      store: "app_store"
    };
    var ent = {
      grace_period_expires_date: null,
      purchase_date: "2022-09-08T01:04:17Z",
      product_identifier: productId,
      expires_date: "2099-12-18T01:04:17Z"
    };
    obj.Attention = "恭喜你抓到元数据！由墨鱼分享，请勿售卖或分享他人！";
    obj.subscriber.subscriptions[productId] = sub;
    obj.subscriber.entitlements = {};
    if (key.indexOf("&") !== -1) {
      var parts = key.split("&");
      for (var p = 0; p < parts.length; p++) obj.subscriber.entitlements[parts[p]] = ent;
    } else {
      obj.subscriber.entitlements[key] = ent;
    }
    return obj;
  }

  function matchLegacy(u) {
    var m = /*__LEGACY_RE__*/ null;
    if (!m) return null;
    var hit = m.exec(u);
    if (!hit) return null;
    var table = /*__LEGACY_TABLE__*/ "";
    var needle = "\n" + hit[0] + "\t";
    var idx = table.indexOf(needle);
    if (idx === -1) return null;
    var start = idx + needle.length;
    var end = table.indexOf("\n", start);
    var row = (end === -1 ? table.slice(start) : table.slice(start, end)).split("\t");
    return row;
  }

  /*__HANDLERS__*/
})();
