/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { '/*': ['./templates/**/*'] },
  async rewrites() {
    const backend = (process.env.BACKEND_URL || (process.env.NODE_ENV === 'production'
      ? 'https://agro-digi-api-humayun.onrender.com'
      : 'http://localhost:3001')).replace(/\/+$/, '');
    return { beforeFiles: [{ source: '/api/:path*', destination: backend + '/api/:path*' }], afterFiles: [], fallback: [] };
  },
};
export default nextConfig;
