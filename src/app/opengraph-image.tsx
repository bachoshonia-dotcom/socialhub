import { ImageResponse } from "next/og";

export const alt = "SocialHub — connect with friends in real time";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview card (Facebook, X, Slack, iMessage…) for every page that doesn't define its own. */
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(135deg, #1877F2 0%, #4F6BFF 55%, #8B5CF6 100%)", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 96, height: 96, borderRadius: 28, background: "white", color: "#1877F2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 64, fontWeight: 900 }}>S</div>
          <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>socialhub</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, maxWidth: 900 }}>Connect with friends — in real time.</div>
          <div style={{ fontSize: 32, opacity: 0.9 }}>Stories · Messenger · Groups · on web, iOS and Android</div>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {["Nino loved your photo", "Luka: see you at 8?", "3 new friend requests"].map((t) => (
            <div key={t} style={{ display: "flex", background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 999, padding: "14px 26px", fontSize: 26 }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
