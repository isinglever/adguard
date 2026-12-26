;(function () {
  try {
    if (!$response || !$response.body) {
      $done({});
      return;
    }

    var body = $response.body;
    var requestUrl =
      typeof $request !== 'undefined' && $request && $request.url
        ? $request.url
        : '';

    function getCommand(url) {
      var match = /[?&]cmd=([^&]*)/.exec(url || '');
      if (!match) {
        return '';
      }

      try {
        return decodeURIComponent(match[1]);
      } catch (e) {
        return match[1];
      }
    }

    function hasMembershipSaleTarget(value) {
      if (!value || typeof value !== 'object') {
        return false;
      }

      if (value.actionScreen === 'MembershipTimeSaleLayer') {
        return true;
      }

      var targets = [value.link, value.uri, value.actionUrl, value.deepLink];
      for (var i = 0; i < targets.length; i += 1) {
        if (
          typeof targets[i] === 'string' &&
          targets[i].indexOf('MembershipTimeSaleLayer') !== -1
        ) {
          return true;
        }
      }

      return false;
    }

    function isPromotionNode(value) {
      if (!value || typeof value !== 'object') {
        return false;
      }

      var type = typeof value.type === 'string' ? value.type.toLowerCase() : '';

      if (type === 'ad' || type === 'membershiptimesalehomebanner') {
        return true;
      }

      if (
        typeof value.stepTitle === 'string' &&
        value.stepTitle.trim().toUpperCase() === 'AD'
      ) {
        return true;
      }

      if (hasMembershipSaleTarget(value)) {
        return true;
      }

      return (
        (type === 'cakemessage' || type === 'forumbanner') &&
        isPromotionNode(value.data)
      );
    }

    function prunePromotions(value) {
      if (!value || typeof value !== 'object') {
        return;
      }

      if (Array.isArray(value)) {
        for (var i = value.length - 1; i >= 0; i -= 1) {
          var item = value[i];
          if (isPromotionNode(item)) {
            value.splice(i, 1);
          } else {
            prunePromotions(item);
            if (
              item &&
              item.type === 'classBanner' &&
              Array.isArray(item.data) &&
              item.data.length === 0
            ) {
              value.splice(i, 1);
            }
          }
        }
        return;
      }

      var keys = Object.keys(value);
      for (var j = 0; j < keys.length; j += 1) {
        var key = keys[j];
        if (
          /^membershipTimeSale(?:Home)?Banner$/i.test(key) ||
          isPromotionNode(value[key])
        ) {
          delete value[key];
        } else {
          prunePromotions(value[key]);
        }
      }
    }

    if (!/^\s*[\[{]/.test(body)) {
      $done({});
      return;
    }

    var command = getCommand(requestUrl);

    if (command === '/app/start' || command === '/auth/account') {
      $done({});
      return;
    }
    var obj = JSON.parse(body);
    prunePromotions(obj);

    $done({ body: JSON.stringify(obj) });
  } catch (e) {
    console.log('cake web script error: ' + e);
    if ($response && $response.body) {
      $done({ body: $response.body });
    } else {
      $done({});
    }
  }
})();
