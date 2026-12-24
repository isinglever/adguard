// Generated entry point: node tools/build-revenuecat-router.js
// One RevenueCat owner for Surge; app handlers are bundled locally at build time.
// Legacy source: js/revenue.js sha256=c1b99d7a5592d2b17de5733e327d5288341df2ad9b1b075224aec3cced642154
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
    var m = /^(?:Subtracky|Accountit\/|Haushaltsbuch|%E8%BD%A6%E7%A5%A8%E7%A5%A8|FinancialNote|QingLong|CircleTime\/|ScreenRecordCase\/|Chronicling\/|Yosum\/|Rec\/|Currency-Converter\/|Precious\/|GBA\/|mark_cup\/|Wake%20Music|Photomator|StepUp\/|SleepMaster\/|Notedrafts|Photon\/|MusicBox\/|Rats%20Project|Grain\/|Ground%20News|GroundNews|AudioPlayer|FoJiCam\/|pdfai_app\/|LUTCamera|totowallet|Today%20App\/|Aphrodite|timetrack\.io|LiveWallpaper|SharkSMS|%E7%BE%8E%E5%A6%86%E6%97%A5%E5%8E%86|Aula\/|Project%20Delta\/|apollo|Unfold|LockFlow\/|iplayTV\/|widget_art|OneBox|Taskbit\/|Medication%20List\/|Pillow|DecibelMeter\/|nbcamera\/|1Blocker|VSCO|UTC|%E8%AC%8E%E5%BA%95%E9%BB%91%E8%86%A0|%E8%AC%8E%E5%BA%95%E6%99%82%E9%90%98|OffScreen|ScannerPro|Duplete\/|Ooga\/|WhiteCloud|HTTPBot|audiomack|server_bee|simple-|streaks|andyworks-calculator|vibes|CountDuck|IPTVUltra|Happy%3ADays|PDF_convertor\/|ChatGPTApp|APTV|TouchRetouchBasic|My%20Jump%20Lab|%E7%9B%AE%E6%A0%87%E5%9C%B0%E5%9B%BE|Paku|Awesome%20Habits|Gear|MoneyThings|Anybox|Fileball|Noto|Grow|WidgetSmith|Reflix|Percento|Planny|CPUMonitor|Locket|My%20Tim|Photom|mizframa|YzyFit\/|ImageX|Fin|Ledger|One4Wall|PhotoMark\/|SimpleScan\/|OneWidget|CardPhoto|ProCamera|Journal_iOS\/|LemonKeepAccounts\/|PDF%20Viewer|PhotoRoom|Decision|Tangerine|PastePal|Fiery|Airmail|Stress|PinPaper|Echo|MyThings|Overdue|BlackBox|Spektr|MusicMate|%E4%BA%8B%E7%BA%BF|Tasks|Currency|money_manager|fastdiet|Blurer|Everlog|reader|GetFace|intervalFlow|Period%20Calendar|Cookie|ScientificCalculator|MOZE|1LemonKeepAccounts\/|To%20Me\/|%E8%A8%80%E5%A4%96%E7%AD%86%E8%A8%98\/|alcohol\.tracker|DayPoem|Budget%20Flow|G%20E%20I%20S%20T|multitimer_app|Darkroom|tiimo|FaceMa\/|Record2Text\/|jinduoduo_calculator|Focused%20Work|GoToSleep|kegel|Ochi|Pomodoro|universal\/|ShellBean\/|AI%20Art%20Generator\/|Email%20Me|GoodThing\/|Reels%20Editor|com\.dison\.diary|iRead|jizhi|card\/|EraseIt\/|Alpenglow|MindBreathYoga\/|MetadataEditor|%E6%9F%A5%E5%A6%86%E5%A6%86|%E5%85%83%E6%B0%94%E8%AE%A1%E6%97%B6|WidgetCat|Emphasis\/|FormScanner\/|streamer\/|NeatNook\/|Blackout\/|Budgetify\/|Dedupe\/|Wozi)/;
    if (!m) return null;
    var hit = m.exec(u);
    if (!hit) return null;
    var table = "\nSubtracky\tpremium\tpremium_subtracky_lifetime\nAccountit/\tspenditPlus\tDesignTech.SIA.Spendit.Plus.Lifetime\nHaushaltsbuch\tfull_access\tcom.fabian.hasse.haushaltsbuch.upgrade.combined\n%E8%BD%A6%E7%A5%A8%E7%A5%A8\tvip+watch_vip\nFinancialNote\tcategory\nQingLong\tPremium\nCircleTime/\tPremium\nScreenRecordCase/\tPremium\nChronicling/\tPremium\nYosum/\tPremium\nRec/\trec.paid\trec.paid.onetime\nCurrency-Converter/\tpro\nPrecious/\tPro\nGBA/\txGBA.pro\nmark_cup/\tpremiun\nWake%20Music\tpremium\tcom.OfflineMusic.www.lifetime198\nPhotomator\tpixelmator_photo_pro_access\nStepUp/\tpremiun\nSleepMaster/\tpremium\tsm_14999_lifetime\nNotedrafts\tpro_entitlement\nPhoton/\tphoton.paid\tphoton.bundle.yearly\nMusicBox/\tPremium\tmusicbox_2999_lifetime\nRats%20Project\tPandaTracker_Premiumv2\tmonthly_subscription_discount_idv3\nGrain/\tgold\tlifetimeMembership\nGround%20News\tpremium\tcom.groundnews.ios.yearly.premium\nGroundNews\tpremium\tcom.groundnews.ios.yearly.premium\nAudioPlayer\tPro\nFoJiCam/\tProVersionLifeTime\npdfai_app/\tpremium\nLUTCamera\tProVersion\tcom.uzero.funforcam.monthlysub\ntotowallet\tall\tcom.ziheng.totowallet.yearly\nToday%20App/\tPremium\tTodayApp_Lifetime\nAphrodite\tall\ntimetrack.io\tatimelogger-premium-plus\nLiveWallpaper\tPro access\nSharkSMS\tVIP\tcom.lixkit.diary.permanent_68\n%E7%BE%8E%E5%A6%86%E6%97%A5%E5%8E%86\tPro access\nAula/\tPro access\nProject%20Delta/\trc_entitlement_obscura_ultra\napollo\tall\nUnfold\tREDUCED_PRO_YEARLY\tUNFOLD_PRO_YEARLY\nLockFlow/\tunlimited_access\niplayTV/\tcom.ll.btplayer.12\nwidget_art\tall\nOneBox\tall\nTaskbit/\tPro\nMedication%20List/\tPremium\nPillow\tpremium\nDecibelMeter/\tPremium\nnbcamera/\tpatron\tcom.andyworks.camera.yearlyPatron\n1Blocker\tpremium\nVSCO\tmembership\nUTC\tEntitlement.Pro\n%E8%AC%8E%E5%BA%95%E9%BB%91%E8%86%A0\tEntitlement.Pro\n%E8%AC%8E%E5%BA%95%E6%99%82%E9%90%98\tEntitlement.Pro\nOffScreen\tEntitlement.Pro\nScannerPro\tplus\nDuplete/\tPro\nOoga/\tOoga\nWhiteCloud\tallaccess\twc_pro_1y\nHTTPBot\tpro\naudiomack\tPremium1\nserver_bee\tPro\nsimple-\tpatron\nstreaks\tpatron\nandyworks-calculator\tpatron\nvibes\tpatron\nCountDuck\tpremium\tLifetime\nIPTVUltra\tpremium\nHappy%3ADays\tpro\thappy_999_lifetime\nPDF_convertor/\tVIP\tcom.pdf.convertor.forever\nChatGPTApp\tAdvanced\nAPTV\tpro\nTouchRetouchBasic\tpremium\nMy%20Jump%20Lab\tlifetime\n%E7%9B%AE%E6%A0%87%E5%9C%B0%E5%9B%BE\tpro\nPaku\tpro\nAwesome%20Habits\tpremium\nGear\tpro\tcom.gear.app.yearly\nMoneyThings\tPremium\nAnybox\tpro\nFileball\tfilebox_pro\nNoto\tpro\nGrow\tgrow.pro\tgrow_lifetime\nWidgetSmith\tPremium\nReflix\tcom.magicgroot.reflix.entitlements\tcom.magicgroot.reflix.subs.lifetime\nPercento\tpremium\nPlanny\tpremium\nCPUMonitor\tPro\nLocket\tGold\nMy%20Tim\tPro\nPhotom\tpremium\tpixelmator_photo_pro_subscription_v1_pro_offer\nmizframa\tpremium\tmf_20_lifetime2\nYzyFit/\tpro\tyzyfit_lft_v2\nImageX\timagex.pro.ios\timagex.pro.ios.lifetime\nFin\tpremium\tcom.circles.fin.premium.yearly\nLedger\tPro\tcom.lifetime.pro\nOne4Wall\tlifetime\tlifetime_key\nPhotoMark/\tPro\tcom.photo.mark.forever\nSimpleScan/\tpremium\tcom.atlantia.SimpleScan.Purchases.Lifetime\nOneWidget\tallaccess\nCardPhoto\tpremium\nProCamera\tprivate_lightbox_entitlement&san_fran_entitlement&pro_camera_up_entitlement&procamera_full_entitlement\tcom.cocologics.ProCamera.Up.Yearly\nJournal_iOS/\tPRO\nLemonKeepAccounts/\tVIP\tlm_1_1month\nPDF%20Viewer\tsub.pro\nPhotoRoom\tbusiness\nDecision\tcom.nixwang.decision.entitlements.pro\nTangerine\tPremium\nPastePal\tpremium\nFiery\tpremium\nAirmail\tAirmail Premium\nStress\tStressWatch Pro\nPinPaper\tallaccess\nEcho\tPLUS\nMyThings\tpro\txyz.jiaolong.MyThings.pro.infinity\nOverdue\tPro\nBlackBox\tplus\tapp.filmnoir.appstore.purchases.lifetime\nSpektr\tpremium\nMusicMate\tpremium\tmm_lifetime_68_premium\n%E4%BA%8B%E7%BA%BF\tpro\txyz.jiaolong.eventline.pro.lifetime\nTasks\tPro\nCurrency\tplus\nmoney_manager\tpremium\nfastdiet\tpremium\nBlurer\tpaid_access\nEverlog\tpremium\nreader\tvip2\tcom.valo.reader.vip2.year\nGetFace\tPro access\nintervalFlow\tAll Access\twodtimer_lf_free\nPeriod%20Calendar\tPremium\tcom.lbrc.PeriodCalendar.premium.yearly\nCookie\tallaccess\tapp.ft.Bookkeeping.lifetime\nScientificCalculator\tpremium\tcom.simpleinnovation.calculator.ai.premium.yearly.base\nMOZE\tpremium\n1LemonKeepAccounts/\tVIP\tlm_1_1month\nTo%20Me/\tPremium\n%E8%A8%80%E5%A4%96%E7%AD%86%E8%A8%98/\tPremium\nalcohol.tracker\tpro\tdrinklog_lifetime\nDayPoem\tPro Lifetime\nBudget%20Flow\tfull_access\tcom.fabian.hasse.haushaltsbuch.upgrade.combined\nG%20E%20I%20S%20T\tmemorado_premium\nmultitimer_app\tpremium\ttimus_lt\nDarkroom\tco.bergen.Darkroom.entitlement.allToolsAndFilters\ntiimo\tfull_access\nFaceMa/\tPro access\nRecord2Text/\tPro access\njinduoduo_calculator\tjinduoduoapp\tmobile_vip\nFocused%20Work\tPro\nGoToSleep\tPro\nkegel\tkegel_pro\nOchi\tPro\nPomodoro\tPlus\tcom.MINE.PomodoroTimer.plus.yearly\nuniversal/\tPremium\tremotetv.yearly.07\nShellBean/\tpro\tcom.ningle.shellbean.subscription.year\nAI%20Art%20Generator/\tUnlimited Access\nEmail%20Me\tpremium\nGoodThing/\tpro\tgoodhappens_basic_year\nReels%20Editor\tUnlimited Access\ncom.dison.diary\tvip\niRead\tvip\njizhi\tjizhi_vip\ncard/\tvip\nEraseIt/\tProVersionLifeTime\nAlpenglow\tnewPro\nMindBreathYoga/\tlifetimeusa\nMetadataEditor\tunlimited_access\n%E6%9F%A5%E5%A6%86%E5%A6%86\tPro access\n%E5%85%83%E6%B0%94%E8%AE%A1%E6%97%B6\tplus\nWidgetCat\tMiaoWidgetPro\nEmphasis/\tpremium\nFormScanner/\tPro\tformscanner_lifetime\nstreamer/\tPremium\nNeatNook/\tcom.neatnook.pro\tcom.neatnook.pro.forever\nBlackout/\tpremium\tblackout_299_lt\nBudgetify/\tpremium\tbudgetify_3999_lt\nDedupe/\tPro\tcom.curiouscreatorsco.Dedupe.pro.lifetime.notrial.39_99\nWozi\twozi_pro_2023\n";
    var needle = "\n" + hit[0] + "\t";
    var idx = table.indexOf(needle);
    if (idx === -1) return null;
    var start = idx + needle.length;
    var end = table.indexOf("\n", start);
    var row = (end === -1 ? table.slice(start) : table.slice(start, end)).split("\t");
    return row;
  }

  // Source: js/boldvoice.js sha256=c8ac6e5a99b73b858cad3e3740cdb8aa69d2a277e4a7a2a5cb51742f69355507
function runBoldVoice($request, $response, $done) {
// BoldVoice 4.3.9 (5), captured 2026-09-06: local subscription response experiment.
// See module/boldvoice.md for evidence, setup, and unverified backend fields.
(function () {
  var request = typeof $request === "object" && $request ? $request : {};
  var headers = request.headers || {};
  var url = request.url || "";
  var method = String(request.method || "GET").toUpperCase();
  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function header(name) {
    var key = Object.keys(headers).find(function (key) {
      return key.toLowerCase() === name;
    });
    return key ? String(headers[key]) : "";
  }
  var bundle = header("x-client-bundle-id");
  var boldvoice = bundle ? bundle === "com.wellocution.iosapp" : /^BoldVoice\//.test(header("user-agent"));
  var rc = /^https:\/\/api\.(?:revenuecat|rc-backup)\.com\/v1\/(subscribers\/[^/?#]+(?:\/offerings)?\/?|receipts|product_entitlement_mapping)(?:\?[^#]*)?$/.exec(url);
  var profile = /^https:\/\/(?:boldvoice-prod\.herokuapp\.com|production-server-mbem\.onrender\.com)\/api\/v1\/profile(\/subscription)?\/?(?:\?[^#]*)?$/.exec(url);
  var customerInfo = rc && !/\/offerings\/?$/.test(rc[1]) && rc[1] !== "product_entitlement_mapping";
  var rcMethod = rc && (rc[1] === "receipts" ? method === "POST" : method === "GET");
  var profileMethod = profile && (profile[1] ? method === "PUT" : method === "GET");
  if (!(rc && boldvoice && rcMethod) && !profileMethod) return $done({});

  if (typeof $response === "undefined") {
    var cleanHeaders = Object.assign({}, headers);
    Object.keys(cleanHeaders).forEach(function (key) {
      if (/^(?:x-revenuecat-etag|if-none-match|if-modified-since)$/i.test(key)) delete cleanHeaders[key];
    });
    return $done({ headers: cleanHeaders });
  }
  // Offerings and the product mapping need fresh bodies, but no response edits.
  if (rc && !customerInfo) return $done({});

  try {
    var status = $response.status || $response.statusCode;
    if (status && !/^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status))) return $done({});
    var body = JSON.parse($response.body);
    if (!record(body)) return $done({});
    var user = profile ? (profile[1] ? body : body.user) : null;
    if (profile && (!record(user) || typeof user.isSubscriber !== "boolean")) return $done({});
    var subscriber = profile ? user.subscriptionData : body.subscriber;
    if (!record(subscriber) || !record(subscriber.entitlements) || !record(subscriber.subscriptions)) return $done({});

    var product = "com.wellocution.iosapp.subscription.yearone";
    var expires = "2099-12-01T00:00:00Z";
    var previous = record(subscriber.subscriptions[product]) ? subscriber.subscriptions[product] : {};
    var oldEntitlement = record(subscriber.entitlements.subscription) ? subscriber.entitlements.subscription : {};
    // Preserve an existing, valid purchase date; do not generate a future purchase.
    function purchaseDate(value, fallback) {
      var timestamp = typeof value === "string" ? Date.parse(value) : NaN;
      return Number.isFinite(timestamp) && timestamp <= Date.now() ? value : fallback;
    }
    var purchase = purchaseDate(previous.purchase_date, purchaseDate(oldEntitlement.purchase_date, new Date().toISOString()));
    var subscription = Object.assign({}, previous, {
      is_sandbox: false,
      ownership_type: "PURCHASED",
      period_type: "normal",
      store: "app_store",
      purchase_date: purchase,
      original_purchase_date: purchaseDate(previous.original_purchase_date, purchase),
      expires_date: expires,
      grace_period_expires_date: null,
      billing_issues_detected_at: null,
      unsubscribe_detected_at: null,
      refunded_at: null,
      auto_resume_date: null
    });
    subscriber.subscriptions[product] = subscription;
    subscriber.entitlements.subscription = Object.assign({}, oldEntitlement, {
      product_identifier: product,
      purchase_date: purchase,
      expires_date: expires,
      grace_period_expires_date: null
    });
    if (profile) {
      // The capture contains only expired_trial and an empty activeSubscriptions.
      // "active" and this product-keyed map are assumptions for in-app testing.
      user.isSubscriber = true;
      // Local Super upsell experiment; the banner's condition is not verified.
      // This does not establish a RevenueCat Pro entitlement or server access.
      user.isProSubscriber = true;
      user.subStatus = "active";
      user.subProduct = product;
      user.subscription_renews_or_expires_date = expires;
      user.grace_period_expires_date = null;
      user.last_purchase_date = purchase;
      user.failed_payment_date = null;
      user.refund_date = null;
      user.cancelled_date = null;
      if (Object.prototype.hasOwnProperty.call(user, "subscription_duration_in_months")) user.subscription_duration_in_months = 12;
      if (Object.prototype.hasOwnProperty.call(user, "subscription_store")) user.subscription_store = "app_store";
      if (record(subscriber.activeSubscriptions)) subscriber.activeSubscriptions[product] = Object.assign({}, subscription);
    }
    return $done({ body: JSON.stringify(body) });
  } catch (_) {
    return $done({});
  }
})();

}

// Source: js/spark.js sha256=c4df9719ebe6bed273e27a5a913410258e89ac9fb033faf2944fa301e8f7236f
function runSpark($request, $response, $done) {
// Spark 1.45.0 (600): local subscription-response experiment for Surge.
// The 2026-09-25 receipt response confirms the "pro" entitlement and product.
(function () {
  var request = typeof $request === "object" ? $request : {};
  var headers = request.headers || {};
  function header(name) {
    var key = Object.keys(headers).find(function (key) {
      return key.toLowerCase() === name;
    });
    return key ? String(headers[key]) : "";
  }
  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  var bundle = header("x-client-bundle-id");
  var spark = bundle ? bundle === "com.mindcompany.spark" : /^Spark\//.test(header("user-agent"));
  var endpoint = /^https:\/\/api\.(?:revenuecat|rc-backup)\.com\/v1\/(?:subscribers\/[^/?#]+\/?|receipts)(?:\?[^#]*)?$/;
  if (!spark || !endpoint.test(request.url || "")) return $done({});

  if (typeof $response === "undefined") {
    var cleanHeaders = Object.assign({}, headers);
    Object.keys(cleanHeaders).forEach(function (key) {
      if (/^(?:x-revenuecat-etag|if-none-match)$/i.test(key)) delete cleanHeaders[key];
    });
    return $done({ headers: cleanHeaders });
  }

  try {
    var status = $response.status || $response.statusCode;
    if (status && !/^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status))) return $done({});
    var body = JSON.parse($response.body);
    if (!record(body) || !record(body.subscriber)) return $done({});
    var subscriber = body.subscriber;
    if (!record(subscriber.entitlements) || !record(subscriber.subscriptions)) return $done({});

    var product = "ios_subscription_annual_intro_7d_39.99_2026.03.10";
    var currentSubscription = record(subscriber.subscriptions[product]) ? subscriber.subscriptions[product] : {};
    var currentPro = record(subscriber.entitlements.pro) ? subscriber.entitlements.pro : {};
    var purchase = currentPro.purchase_date || currentSubscription.purchase_date || "2026-09-25T00:00:00Z";
    var expires = "2099-12-01T00:00:00Z";
    subscriber.subscriptions[product] = Object.assign({}, currentSubscription, {
      is_sandbox: false,
      ownership_type: "PURCHASED",
      period_type: "normal",
      store: "app_store",
      purchase_date: purchase,
      original_purchase_date: currentSubscription.original_purchase_date || purchase,
      expires_date: expires,
      grace_period_expires_date: null,
      billing_issues_detected_at: null,
      unsubscribe_detected_at: null
    });
    subscriber.entitlements.pro = Object.assign({}, currentPro, {
      product_identifier: product,
      purchase_date: purchase,
      expires_date: expires,
      grace_period_expires_date: null
    });
    return $done({ body: JSON.stringify(body) });
  } catch (_) {
    return $done({});
  }
})();

}

// Source: js/drops.js sha256=2ced66a5e45e1ee32d2b83b4cc081c4b5ff28bb5273a7bdbf5937d6a28fb93df
function runDrops($request, $response, $done) {
// Drops 41.0.0 (com.planblabs.drops.italian): local RevenueCat subscription handler for Surge.
// Confirmed from /v1/product_entitlement_mapping: entitlement "premium", 285 products.
(function () {
  var request = typeof $request === "object" && $request ? $request : {};
  var headers = request.headers || {};
  function header(name) {
    var key = Object.keys(headers).find(function (key) {
      return key.toLowerCase() === name;
    });
    return key ? String(headers[key]) : "";
  }
  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  var bundle = header("x-client-bundle-id");
  var drops = bundle
    ? (bundle === "com.planblabs.drops" || bundle.indexOf("com.planblabs.drops.") === 0)
    : /^Drops\//.test(header("user-agent"));
  var endpoint = /^https:\/\/api\.(?:revenuecat|rc-backup)\.com\/v1\/(?:subscribers\/[^/?#]+\/?|receipts)(?:\?[^#]*)?$/;
  if (!drops || !endpoint.test(request.url || "")) return $done({});

  if (typeof $response === "undefined") {
    var cleanHeaders = Object.assign({}, headers);
    Object.keys(cleanHeaders).forEach(function (key) {
      if (/^(?:x-revenuecat-etag|if-none-match|if-modified-since)$/i.test(key)) delete cleanHeaders[key];
    });
    return $done({ headers: cleanHeaders });
  }

  try {
    var status = $response.status || $response.statusCode;
    if (status && !/^(?:HTTP\/\S+\s+)?2\d\d\b/.test(String(status))) return $done({});
    var body = JSON.parse($response.body);
    if (!record(body) || !record(body.subscriber)) return $done({});
    var subscriber = body.subscriber;
    if (!record(subscriber.entitlements) || !record(subscriber.subscriptions)) return $done({});

    var product = "premium_yearly_full_price_tier_a_int";
    var currentSubscription = record(subscriber.subscriptions[product]) ? subscriber.subscriptions[product] : {};
    var currentPremium = record(subscriber.entitlements.premium) ? subscriber.entitlements.premium : {};
    var purchase = currentPremium.purchase_date || currentSubscription.purchase_date || subscriber.original_purchase_date || subscriber.first_seen || "2026-12-24T00:00:00Z";
    var expires = "2099-12-01T00:00:00Z";
    subscriber.subscriptions[product] = Object.assign({}, currentSubscription, {
      is_sandbox: false,
      ownership_type: "PURCHASED",
      period_type: "normal",
      store: "app_store",
      purchase_date: purchase,
      original_purchase_date: currentSubscription.original_purchase_date || purchase,
      expires_date: expires,
      grace_period_expires_date: null,
      billing_issues_detected_at: null,
      unsubscribe_detected_at: null
    });
    subscriber.entitlements.premium = Object.assign({}, currentPremium, {
      product_identifier: product,
      purchase_date: purchase,
      expires_date: expires,
      grace_period_expires_date: null
    });
    return $done({ body: JSON.stringify(body) });
  } catch (_) {
    return $done({});
  }
})();

}

// Source: js/revenuecat.js sha256=ec6fc551aa7c034a78bfc79ea46381ea1b9a0d3c03af37e3885d2040d048b34a
function runElevate($request, $response, $done) {
var ua = $request.headers['User-Agent'] || $request.headers['user-agent'];
let obj = JSON.parse($response.body);
if (ua.indexOf('ChatGPTApp') != -1)
{

}
else if (ua.indexOf('Elevate') != -1)
{
  obj["subscriber"]["subscriptions"]= {
    "com.elevateapp.elevate.lifetime_subscription": {
      "is_sandbox": false,
      "period_type": "active",
      "billing_issues_detected_at": null,
      "unsubscribe_detected_at": null,
      "expires_date": "2099-12-01T03:51:32Z",
      "original_purchase_date": "2019-10-31T02:51:33Z",
      "purchase_date": "2019-10-31T02:51:32Z",
      "store": "app_store"
    }
  };
obj["subscriber"]["entitlements"]= {
    "pro": {
      "expires_date": "2099-12-01T03:51:32Z",
      "product_identifier": "com.elevateapp.elevate.lifetime_subscription",
      "purchase_date": "2019-10-31T02:51:32Z"
    }
  };
}

$done({body: JSON.stringify(obj)});

}
})();
