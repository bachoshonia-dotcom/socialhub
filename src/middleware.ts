import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, bearerToken, verifySession } from "@/lib/jwt";

// Pages reachable by everyone, signed in or not (store listings link to them)
const OPEN_PAGES = ["/privacy", "/terms"];
// Pages reachable while signed out
const PUBLIC_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];
// API routes reachable while signed out (each still validates its own input)
const PUBLIC_API = ["/api/auth/", "/api/pusher/webhook", "/api/health"]; // the webhook verifies Pusher's HMAC signature itself
const CRON_API = ["/api/cron/"];

const APP_HOST = (() => {
  try {
    const url = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
    return url ? new URL(url).host : null;
  } catch {
    return null;
  }
})();

/**
 * Same-origin check by host. `req.nextUrl.origin` can't be used: behind Docker / a reverse proxy the
 * standalone server builds it from its bind address (http://0.0.0.0:3000), not the host the browser used.
 */
function isSameOrigin(origin: string, req: NextRequest) {
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const requestHost = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host");
  return host === requestHost || host === APP_HOST || host === req.nextUrl.host;
}

/**
 * Edge middleware: verifies the JWT from the HttpOnly cookie (signature + expiry).
 * Route handlers additionally check the token version against the DB (revocation).
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // CSRF defence in depth (cookies are SameSite=Lax): reject cross-site mutating API requests.
  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    if (origin && !isSameOrigin(origin, req) && !CRON_API.some((p) => pathname.startsWith(p)))
      return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  if (!isApi && OPEN_PAGES.includes(pathname)) return NextResponse.next();

  if (isApi && (PUBLIC_API.some((p) => pathname.startsWith(p)) || CRON_API.some((p) => pathname.startsWith(p))))
    return NextResponse.next();

  // browser: HttpOnly cookie · mobile app: Authorization: Bearer (API only)
  const bearer = isApi ? bearerToken(req.headers.get("authorization")) : null;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value ?? bearer);
  const isPublicPage = PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (!session) {
    if (isApi) return NextResponse.json({ error: "You need to log in" }, { status: 401 });
    if (isPublicPage) return NextResponse.next();
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
    const res = NextResponse.redirect(url);
    if (req.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE); // expired / tampered
    return res;
  }

  if (!isApi) {
    if (isPublicPage && pathname !== "/reset-password") return NextResponse.redirect(new URL("/", req.url));
    if (!session.onb && !pathname.startsWith("/onboarding")) return NextResponse.redirect(new URL("/onboarding", req.url));
    if (session.onb && pathname.startsWith("/onboarding")) return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // SEO / PWA files (robots, sitemap, manifest, OG images, icons) are public so crawlers & link previews work
  matcher: ["/((?!_next/|uploads/|icons/|favicon.ico|icon.svg|logo.svg|robots.txt|sitemap.xml|manifest.webmanifest|opengraph-image|twitter-image|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|mp4)$).*)"],
};
