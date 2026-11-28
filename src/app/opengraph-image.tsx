import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = `${siteConfig.name}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default social sharing image (brand colours from the design tokens). */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#F7F9F8",
        padding: 72,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            background: "#176B50",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              background: "#FFFFFF",
              marginRight: 6,
              marginBottom: 10,
            }}
          />
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              background: "#FFFFFF",
              opacity: 0.72,
              marginTop: 18,
            }}
          />
        </div>
        <div style={{ fontSize: 44, fontWeight: 700, color: "#17211D", display: "flex" }}>
          Sewa<span style={{ color: "#176B50" }}>Connect</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 76,
            fontWeight: 700,
            color: "#17211D",
            lineHeight: 1.05,
            letterSpacing: -2,
          }}
        >
          <span>Find trusted people.</span>
          <span>Get things done.</span>
        </div>
        <div style={{ fontSize: 30, color: "#68736D" }}>
          Manually verified local professionals across Nepal.
        </div>
      </div>
    </div>,
    size,
  );
}
