import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Occupi: bookings from your email, one calendar, your own booking site";

const bar = (left: number, width: number, color: string) => <div style={{ position: "absolute", left, width, height: 40, borderRadius: 10, background: color }} />;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0a1f55", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#f6b31a" }}>Occupi</div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.08, maxWidth: 900 }}>Stop copying bookings into your calendar.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", position: "relative", height: 40 }}>{bar(0, 320, "#e0475b")}{bar(520, 240, "#2f6fed")}</div>
          <div style={{ display: "flex", position: "relative", height: 40 }}>{bar(180, 260, "#3b6fd0")}{bar(700, 356, "#8a68d8")}</div>
        </div>
      </div>
    ),
    size,
  );
}
