import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep `next dev` and `next build` from clobbering each other's webpack chunks.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  experimental: {
    // Excel lead uploads go through a server action; allow files up to 10 MB.
    serverActions: { bodySizeLimit: "12mb" },
  },
  serverExternalPackages: ["exceljs", "@prisma/adapter-pg", "pg"],
};

export default nextConfig;
