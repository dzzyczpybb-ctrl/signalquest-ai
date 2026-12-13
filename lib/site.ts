/**
 * The app's own address, for links in emails and for turning on secure-site
 * protections. Vercel provides its address without "https://". Set SITE_URL to
 * use a different one.
 */
export function findSiteUrl(env: Record<string, string | undefined>): string {
  if (env.SITE_URL) return env.SITE_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const siteUrl = findSiteUrl(process.env);
export const isSecureSite = siteUrl.startsWith("https:");
