// metro.config.js
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// -----------------------------------------------------------------------------
// Firebase / Expo SDK 53: allow “.cjs” files and use classic Node “exports”
// resolution so Firebase sub‑packages are bundled correctly.
// -----------------------------------------------------------------------------
config.resolver.sourceExts = config.resolver.sourceExts || [];
if (!config.resolver.sourceExts.includes("cjs")) {
config.resolver.sourceExts.push("cjs");
}

config.resolver.unstable_enablePackageExports = false;
// -----------------------------------------------------------------------------
module.exports = config;