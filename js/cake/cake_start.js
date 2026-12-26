let obj = JSON.parse($response.body);

if (!obj.extra || typeof obj.extra !== "object" || Array.isArray(obj.extra)) {
    obj.extra = {};
}

obj.extra.subscriptionStatus = "FREE_TRIAL";
obj.extra.membershipSource = "CAKE";
obj.extra.membership = "PLUS";

$done({body: JSON.stringify(obj)});
