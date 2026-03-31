import { copyFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config, { isServer }) {
    // Handle WASM files for @iota/identity-wasm
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };

    // Add rule for wasm files
    config.module.rules.push({
      test: /\.wasm$/,
      type: "asset/resource",
    });

    if (isServer) {
      // Copy WASM file to the server output so it can be found at runtime
      config.plugins.push({
        apply(compiler) {
          compiler.hooks.afterEmit.tapAsync("CopyWasm", (_compilation, callback) => {
            const src = join(
              process.cwd(),
              "node_modules/@iota/identity-wasm/node/identity_wasm_bg.wasm"
            );
            const destDir = join(process.cwd(), ".next/server/vendor-chunks");
            const dest = join(destDir, "identity_wasm_bg.wasm");
            if (existsSync(src) && !existsSync(dest)) {
              mkdirSync(destDir, { recursive: true });
              copyFileSync(src, dest);
              console.log("[next.config] Copied identity_wasm_bg.wasm to .next/server/vendor-chunks/");
            }
            callback();
          });
        },
      });
    }

    return config;
  },
};

export default nextConfig;
