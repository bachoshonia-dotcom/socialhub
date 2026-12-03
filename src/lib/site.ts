/** Canonical site URL for metadata, sitemap and OG images (APP_URL, else the host's own URL: Render / Vercel). */
export const SITE_URL = (
  process.env.APP_URL ||
  process.env.RENDER_EXTERNAL_URL || // set automatically on Render, e.g. https://socialhub.onrender.com
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/$/, "");

export const SITE = {
  name: "SocialHub",
  title: "SocialHub — connect with friends in real time",
  description: "SocialHub is where friends share photos, stories and moments, chat in real time and join groups around what they love.",
  themeColor: "#1877F2",
};

/** Contact address on /privacy and /terms (set CONTACT_EMAIL; store listings need a working one). */
export const contactEmail = () => process.env.CONTACT_EMAIL || `support@${new URL(SITE_URL).hostname}`;
