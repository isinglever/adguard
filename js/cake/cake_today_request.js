;(function () {
  try {
    if (!$request || !$request.url) {
      $done({});
      return;
    }

    var url = $request.url;
    var queryIndex = url.indexOf('?');
    if (queryIndex === -1) {
      $done({});
      return;
    }

    var hashIndex = url.indexOf('#', queryIndex);
    var endIndex = hashIndex === -1 ? url.length : hashIndex;
    var path = url.slice(0, queryIndex);
    var query = url.slice(queryIndex + 1, endIndex);
    var suffix = hashIndex === -1 ? '' : url.slice(hashIndex);
    var params = query ? query.split('&') : [];
    var kept = [];

    for (var i = 0; i < params.length; i += 1) {
      var separatorIndex = params[i].indexOf('=');
      var key = separatorIndex === -1 ? params[i] : params[i].slice(0, separatorIndex);
      var value = separatorIndex === -1 ? '' : params[i].slice(separatorIndex + 1);

      if (decodeQueryPart(key) === 'mtags5' && decodeQueryPart(value) === 'PLUS') {
        continue;
      }
      kept.push(params[i]);
    }

    var rewritten = path + (kept.length ? '?' + kept.join('&') : '') + suffix;
    $done({url: rewritten});
  } catch (e) {
    console.log('cake today request script error: ' + e);
    $done({});
  }

  function decodeQueryPart(value) {
    try {
      return decodeURIComponent(value.replace(/\+/g, ' '));
    } catch (e) {
      return value;
    }
  }
})();
