import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Excel lead uploads go through a server action; allow files up to 10 MB.
    serverActions: { bodySizeLimit: "12mb" },
  },
  serverExternalPackages: ["exceljs", "@prisma/adapter-pg", "pg"],
};

export default nextConfig;
