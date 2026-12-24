#!/usr/bin/env node
// Bundle existing app handlers into one self-contained Surge script.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const root = path.join(__dirname, "..");
const handlers = {
  runBoldVoice: "js/boldvoice.js",
  runSpark: "js/spark.js",
  runDrops: "js/drops.js",
  runElevate: "js/revenuecat.js"
};
const legacyFile = "js/revenue.js";
const sources = Object.fromEntries(Object.entries(handlers).map(([name, file]) => [name, fs.readFileSync(path.join(root, file), "utf8")]));
const legacySource = fs.readFileSync(path.join(root, legacyFile), "utf8");
const legacyHash = crypto.createHash("sha256").update(legacySource).digest("hex");
const mappingLiteral = legacySource.match(/const mapping = (\{[\s\S]*?\n\});/);
if (!mappingLiteral) throw new Error("Cannot find the legacy RevenueCat mapping");
const mapping = vm.runInNewContext("(" + mappingLiteral[1] + ")", {}, { timeout: 1000 });
const allLegacyKeys = Object.keys(mapping);
const prefixes = allLegacyKeys.filter(key => key !== "BoldVoice/" && key !== "Spark");
// Build a single prefix RegExp + flat TSV string table (two AST nodes total)
// and drop the 7.4 KB jsjiami-obfuscated wrapper while preserving exact legacy mapping order.
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const legacyRe = "/^(?:" + prefixes.map(escapeRe).join("|") + ")/";
const legacyTable = "\n" + prefixes.map(key => {
  const effectiveKey = allLegacyKeys.find(other => key.includes(other)) || key;
  const tuple = mapping[effectiveKey];
  if (key.includes("\n") || key.includes("\t") || tuple.some(v => v.includes("\n") || v.includes("\t"))) {
    throw new Error("Unsupported delimiter in legacy mapping entry: " + key);
  }
  return tuple.length > 1 ? key + "\t" + tuple[0] + "\t" + tuple[1] : key + "\t" + tuple[0];
}).join("\n") + "\n";
let output = fs.readFileSync(path.join(root, "source/revenuecat/router.template.js"), "utf8");
for (const marker of ["/*__LEGACY_META__*/", "/*__LEGACY_RE__*/ null", "/*__LEGACY_TABLE__*/ \"\"", "/*__HANDLERS__*/"]) {
  if (output.split(marker).length !== 2) throw new Error("Missing/duplicate template marker: " + marker);
}
output = output.replace("/*__LEGACY_META__*/", () => legacyFile + " sha256=" + legacyHash);
output = output.replace("/*__LEGACY_RE__*/ null", () => legacyRe);
output = output.replace("/*__LEGACY_TABLE__*/ \"\"", () => JSON.stringify(legacyTable));
output = output.replace("/*__HANDLERS__*/", () => Object.entries(sources).map(([name, source]) => {
  const file = handlers[name];
  const hash = crypto.createHash("sha256").update(source).digest("hex");
  return "// Source: " + file + " sha256=" + hash + "\nfunction " + name + "($request, $response, $done) {\n" + source + "\n}";
}).join("\n\n"));
// Keep generated comments clean.
output = output.replace(/^(\/\/[^\n]*?)[ \t]+$/gm, "$1");
new vm.Script(output);
const target = path.join(root, "js/revenuecat_router.js");
if (process.argv.includes("--check")) {
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== output) {
    throw new Error("Router bundle is stale; run node tools/build-revenuecat-router.js");
  }
  console.log("RevenueCat router bundle is current.");
} else {
  fs.writeFileSync(target, output);
  console.log("Built js/revenuecat_router.js (" + Buffer.byteLength(output, "utf8") + " bytes) with " + Object.keys(handlers).length + " local handlers and " + prefixes.length + " deobfuscated legacy mappings.");
}
