const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Run a module only when it is first used, not when the app starts. Expo turns this off by default;
// with 50+ routes and the sample content modules it shortens cold start (principle 24: measured, see README).
config.transformer.getTransformOptions = async () => ({
  transform: { experimentalImportSupport: true, inlineRequires: true },
});

module.exports = config;
