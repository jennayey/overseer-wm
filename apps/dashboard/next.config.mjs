/** @type {import('next').NextConfig} */
// Rover-Dashboard is a zone: the Overseer home app forwards /dashboard/* here,
// so every page and asset lives under /dashboard.
const nextConfig = {
  reactStrictMode: true,
  basePath: "/dashboard",
  transpilePackages: ["@overseer/ui", "@overseer/reports", "@overseer/settings", "@overseer/dashboard-kit", "@overseer/auth", "@overseer/trello", "@overseer/drive"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};
export default nextConfig;
