import { NextResponse } from "next/server";
import { list, del } from "@vercel/blob";

export const runtime = "edge";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const section = (searchParams.get("section") as string | null) || "gallery";

    const prefix =
      section === "product" || section === "products" ? "product/" : "gallery/";

    const { blobs } = await list({ prefix, limit: 1000 });

    // Kirim data yang lebih ringkas ke frontend
    const items = blobs.map((b) => ({
      url: b.url,
      pathname: b.pathname,
      size: b.size,
      uploadedAt: b.uploadedAt,
    }));

    return NextResponse.json({ items });
  } catch (error) {
    console.error("List blobs error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data blob." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const urls: string[] = body.urls || [];

    if (!urls.length) {
      return NextResponse.json(
        { error: "Tidak ada URL yang dikirim untuk dihapus." },
        { status: 400 }
      );
    }

    await del(urls);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete blobs error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus blob." },
      { status: 500 }
    );
  }
}
