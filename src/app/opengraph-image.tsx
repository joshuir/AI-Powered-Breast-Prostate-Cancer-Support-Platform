import { ImageResponse } from "next/og";
import { BRAND } from "@/content/brand";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = `${BRAND.name}: ${BRAND.tagline}`;
export default function Image() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", background: "#0a0d14", color: "#fff", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80 }}><div style={{ fontSize: 44, color: "#8db8ff" }}>{BRAND.name}</div><div style={{ fontSize: 84, lineHeight: 1.05, letterSpacing: -3, maxWidth: 960 }}>{BRAND.tagline}</div></div>, size);
}
