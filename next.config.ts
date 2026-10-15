import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin"],
  // Solo in sviluppo: permette di provare l'app dai telefoni sulla stessa rete (npm run dev:rete).
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*", "*.local"],
  // Foto e audio della caccia in assets/ (privati, non in public/): vanno inclusi nelle funzioni che li leggono.
  outputFileTracingIncludes: {
    "/api/hunt/me": ["./assets/**/*"],
    "/api/hunt/media/\\[id\\]": ["./assets/**/*"],
    "/api/admin/info": ["./assets/**/*"],
  },
};

export default nextConfig;
