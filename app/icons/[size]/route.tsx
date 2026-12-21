import { ImageResponse } from "next/og";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size } = await params;
  if (!["192", "512"].includes(size))
    return new Response(null, { status: 404 });
  const n = Number(size);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "#bdfa64",
        color: "#082325",
        fontWeight: 900,
        fontSize: n * 0.56,
      }}
    >
      K
    </div>,
    { width: n, height: n },
  );
}
