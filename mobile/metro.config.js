const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");
const sharedLibDir = path.join(workspaceRoot, "lib");
const sharedDataDir = path.join(workspaceRoot, "data");

const config = getDefaultConfig(projectRoot);
config.resolver.assetExts.push("glb");

// Watch only shared pure-TS directories so Metro never crawls the Next.js app or root node_modules.
config.watchFolders = [
  ...(config.watchFolders ?? []),
  sharedLibDir,
  sharedDataDir,
];

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
];

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith("@/lib/") || moduleName.startsWith("@/data/")) {
    const mapped = path.join(workspaceRoot, moduleName.slice(2));
    if (defaultResolveRequest) {
      return defaultResolveRequest(context, mapped, platform);
    }
    return context.resolveRequest(context, mapped, platform);
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
