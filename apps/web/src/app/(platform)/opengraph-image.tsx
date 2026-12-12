import { ImageResponse } from "next/og";

import {
  platformOgColors as colors,
  platformOgFonts as fonts,
  loadOgFonts,
  ogSize,
} from "@/lib/og";
import { landingSupportingLine } from "@/lib/site";
import { getRootDomain } from "@/lib/tenancy";

const headline = "Shop everyday essentials.";
const storeName = "RichMart";
const storeHeadline = "Tech, home & travel gear.";
const storeProducts = [
  { name: "65W GaN Charger", price: "$39.00" },
  { name: "Commuter Tumbler", price: "$29.00" },
  { name: "ANC Earbuds", price: "$89.00" },
];
const productText = storeProducts
  .map((product) => `${product.name}${product.price}`)
  .join("");

export const alt = `RichMart. ${headline} ${landingSupportingLine}`;
export const size = ogSize;
export const contentType = "image/png";

function getDisplayDomain() {
  const rootDomain = getRootDomain();
  return rootDomain === "localhost" ? "richmart.vercel.app" : rootDomain;
}

export default async function Image() {
  const address = `${getDisplayDomain()}/s/richmart`;
  const loadedFonts = await loadOgFonts([
    [fonts.regular, `${headline}${landingSupportingLine}${productText}`],
    [fonts.medium, `RichMart${storeName}${storeHeadline}R${productText}`],
    [fonts.mono, address],
  ]);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: colors.background,
        color: colors.foreground,
        fontFamily: fonts.regular.family,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 620,
          padding: "64px 0 64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <svg width={36} height={36} viewBox="0 0 24 24" fill="none">
            <path
              d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"
              stroke={colors.foreground}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <rect
              x="4"
              y="8"
              width="16"
              height="13"
              rx="3.5"
              fill={colors.foreground}
            />
            <circle cx="9.25" cy="12.5" r="1.25" fill={colors.background} />
            <circle cx="14.75" cy="12.5" r="1.25" fill={colors.background} />
          </svg>
          <span
            style={{
              fontFamily: fonts.medium.family,
              fontWeight: 500,
              fontSize: 30,
              letterSpacing: -0.9,
            }}
          >
            RichMart
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <div
            style={{
              fontSize: 96,
              lineHeight: 0.96,
              letterSpacing: -5.8,
              fontWeight: 400,
            }}
          >
            {headline}
          </div>
          <div
            style={{
              display: "flex",
              maxWidth: 500,
              fontSize: 28,
              lineHeight: 1.3,
              letterSpacing: -0.5,
              color: colors.mutedForeground,
            }}
          >
            {landingSupportingLine}
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 700,
          top: 96,
          width: 620,
          height: 600,
          borderRadius: 16,
          backgroundColor: colors.card,
          boxShadow: `0 0 0 1px ${colors.ring}, 0 12px 40px rgba(0, 0, 0, 0.08)`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            height: 56,
            padding: "0 20px",
            borderBottom: `1px solid ${colors.ring}`,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            {[0, 1, 2].map((dot) => (
              <div
                key={dot}
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: 13,
                  backgroundColor: "#dcdcdc",
                }}
              />
            ))}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              height: 32,
              padding: "0 14px",
              borderRadius: 8,
              backgroundColor: colors.shade,
              fontFamily: fonts.mono.family,
              fontSize: 18,
              color: colors.mutedForeground,
            }}
          >
            {address}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            height: 64,
            padding: "0 28px",
            fontFamily: fonts.medium.family,
            fontWeight: 500,
            fontSize: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 32,
              height: 32,
              borderRadius: 8,
              backgroundColor: colors.demoAccent,
              fontSize: 17,
            }}
          >
            K
          </div>
          {storeName}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            height: 210,
            padding: "0 28px 30px",
            backgroundColor: colors.demoAccent,
            fontFamily: fonts.medium.family,
            fontWeight: 500,
            fontSize: 46,
            lineHeight: 1,
            letterSpacing: -2,
          }}
        >
          <div style={{ display: "flex", maxWidth: 360 }}>{storeHeadline}</div>
        </div>
        <div style={{ display: "flex", gap: 16, padding: "24px 28px" }}>
          {storeProducts.map((product) => (
            <div
              key={product.name}
              style={{ display: "flex", flexDirection: "column", width: 140 }}
            >
              <div
                style={{
                  height: 96,
                  borderRadius: 10,
                  backgroundColor: colors.shade,
                }}
              />
              <span
                style={{
                  marginTop: 10,
                  fontFamily: fonts.medium.family,
                  fontWeight: 500,
                  fontSize: 17,
                }}
              >
                {product.name}
              </span>
              <span style={{ fontSize: 17, color: colors.mutedForeground }}>
                {product.price}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>,
    { ...size, fonts: loadedFonts },
  );
}
