import frontendConfig from './frontend/next.config.mjs';

// Keep Render as an independent deployment option. Existing root Vercel
// projects serve the exact same Express backend as Node API functions by default,
// because the old hard-coded Render origin currently returns HTTP 404.
const useRemoteBackend = process.env.API_MODE === 'remote' || process.env.NODE_ENV !== 'production';
export default {
  ...frontendConfig,
  async rewrites() {
    return useRemoteBackend ? frontendConfig.rewrites() : { beforeFiles: [], afterFiles: [], fallback: [] };
  },
};
