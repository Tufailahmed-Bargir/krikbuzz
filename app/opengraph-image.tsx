import { ImageResponse } from "next/og";
export const alt = "Krikbuzz Live cricket match centre";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "linear-gradient(225deg, #6b2f10, #1c110d 60%)",
        padding: 84,
        color: "white",
      }}
    >
      <div style={{ fontSize: 102, fontWeight: 800 }}>Krikbuzz Live</div>
      <div style={{ fontSize: 46, color: "#f5822a", marginTop: 25 }}>
        Mumbai vs Chennai
      </div>
      <div style={{ fontSize: 36, marginTop: 60 }}>
        Five overs per side · Live scores and fan predictions
      </div>
    </div>,
    size,
  );
}
