import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin"],
  // Solo in sviluppo: permette di provare l'app dai telefoni sulla stessa rete (npm run dev:rete).
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*", "*.local"],
};

export default nextConfig;
