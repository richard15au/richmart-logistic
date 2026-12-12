import { ImageResponse } from "next/og";

import { ogColors } from "@/lib/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        backgroundColor: ogColors.foreground,
      }}
    >
      <svg width={124} height={124} viewBox="0 0 24 24" fill="none">
        <path
          d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"
          stroke={ogColors.background}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect
          x="4"
          y="8"
          width="16"
          height="13"
          rx="3.5"
          fill={ogColors.background}
        />
        <circle cx="9.25" cy="12.5" r="1.25" fill={ogColors.foreground} />
        <circle cx="14.75" cy="12.5" r="1.25" fill={ogColors.foreground} />
      </svg>
    </div>,
    size,
  );
}
