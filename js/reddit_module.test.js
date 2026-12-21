const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function rules(name) {
  const source = fs.readFileSync(path.join(__dirname, "../module", name + ".module"), "utf8");
  return source.replace(/^#!.*\n/gm, "").trim();
}

const main = rules("reddit_en_v2");
for (const alias of ["reddit_en", "reddit_trans"]) {
  assert.equal(rules(alias), main, alias + " must match V2 rules");
}

const hosts = main.match(/^hostname = %APPEND% (.+)$/m)[1].split(/,\s*/);
const scripts = [...main.matchAll(/pattern=([^,]+),.*script-path=[^,]+\/js\/([^?,]+)/g)];
assert.equal(scripts.length, 3);
for (const [, , file] of scripts) fs.accessSync(path.join(__dirname, file));
for (const host of ["gql-fed.reddit.com", "cf.gql-fed.reddit.com"]) {
  assert.ok(hosts.includes(host));
  const matching = url => scripts.filter(([, pattern]) => new RegExp(pattern).test(url))
    .map(([, , file]) => file);
  assert.deepEqual(matching("https://" + host + "/"), ["reddit_request_en_v2.js", "reddit_response.js"]);
  assert.deepEqual(matching("https://" + host + "/v2p"), []);
}
