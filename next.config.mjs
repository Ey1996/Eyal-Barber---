/** @type {import('next').NextConfig} */
const buildVersion = process.env.VERCEL_GIT_COMMIT_SHA || process.env.APP_VERSION || "dev";
const nextConfig = {
  // The same value goes into the page and into /api/version, so an open app can tell it is outdated
  env: { NEXT_PUBLIC_APP_VERSION: buildVersion },
};
export default nextConfig;
