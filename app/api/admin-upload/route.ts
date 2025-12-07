import { NextResponse } from "next/server";
import { put } from "@vercel/blob";

export const runtime = "edge";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const section = (formData.get("section") as string | null) || "gallery";

    if (!file) {
      return NextResponse.json(
        { error: "File tidak ditemukan di request." },
        { status: 400 }
      );
    }

    const folder =
      section === "product" || section === "products" ? "product" : "gallery";

    const safeName = file.name.replace(/\s+/g, "-").toLowerCase();
    const objectName = `${folder}/${safeName}`;

    const { url } = await put(objectName, file, {
      access: "public",
    });

    return NextResponse.json({
      success: true,
      url,
      folder,
      name: objectName,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat upload." },
      { status: 500 }
    );
  }
}
