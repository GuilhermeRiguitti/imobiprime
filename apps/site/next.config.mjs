/**
 * Hosts de imagem permitidos no next/image (mídia de imóveis):
 * - picsum.photos: placeholders do modo mock (dev/seed sem R2)
 * - IMAGE_REMOTE_HOSTS: lista separada por vírgula (ex.: pub-xxx.r2.dev,cdn.seudominio.com)
 * Logos/banners de branding usam <img> comum (URL livre do tenant) e não passam por aqui.
 */
const extraHosts = (process.env.IMAGE_REMOTE_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'fastly.picsum.photos' },
      ...extraHosts.map((hostname) => ({ protocol: 'https', hostname })),
    ],
  },
};

export default nextConfig;
