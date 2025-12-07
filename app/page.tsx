"use client";

import { useEffect, useState } from "react";

type Section = "gallery" | "product";

type BlobItem = {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
};

// ⭐ Helper untuk mengubah pathname blob → nama cantik tanpa angka depan
function prettifyName(pathname: string): string {
  // contoh: "product/1765037775664-jamu-mbak-ani.jpg"
  const parts = pathname.split("/");
  const filename = parts[parts.length - 1]; // "1765037775664-jamu-mbak-ani.jpg"

  // buang ekstensi
  const withoutExt = filename.replace(/\.[^.]+$/, ""); // "1765037775664-jamu-mbak-ani"

  // buang angka + "-" di depan (timestamp)
  const withoutTimestamp = withoutExt.replace(/^\d+-/, ""); // "jamu-mbak-ani"

  // ganti -/_ jadi spasi
  const withSpaces = withoutTimestamp.replace(/[-_]+/g, " "); // "jamu mbak ani"

  // rapikan spasi & kapital huruf awal tiap kata
  return withSpaces
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase()); // "Jamu Mbak Ani"
}

export default function HomePage() {
  const [section, setSection] = useState<Section>("gallery");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [items, setItems] = useState<BlobItem[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // popup konfirmasi delete
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // toast "upload berhasil"
  const [showSuccess, setShowSuccess] = useState(false);

  // ⭐ state untuk efek drag & drop
  const [isDragging, setIsDragging] = useState(false);

  // ====== helper pilih file (dipakai oleh klik & drag-drop) ====== ⭐
  const handleSelectFile = (f: File | null) => {
    setFile(f);
    setUploadedUrl(null);
    setError(null);

    if (f) {
      if (!f.type.startsWith("image/")) {
        setPreview(null);
        setError("File harus berupa gambar (JPG/PNG, dll).");
        return;
      }
      const url = URL.createObjectURL(f);
      setPreview(url);
    } else {
      setPreview(null);
    }
  };

  // ====== Ambil daftar blob tiap kali section berubah ======
  useEffect(() => {
    const fetchBlobs = async () => {
      setIsLoadingList(true);
      setError(null);
      setSelected(new Set());
      try {
        const res = await fetch(`/api/blobs?section=${section}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Gagal mengambil data blob.");
        }
        setItems(data.items || []);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Gagal mengambil data blob.";
        setError(message);
      } finally {
        setIsLoadingList(false);
      }
    };

    fetchBlobs();
  }, [section]);

  // ====== Handle pilih file via klik ======
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    handleSelectFile(f); // ⭐ pakai helper
  };

  // ====== Upload ======
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Pilih file terlebih dahulu.");
      return;
    }

    setIsUploading(true);
    setError(null);
    setUploadedUrl(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("section", section);

      const res = await fetch("/api/admin-upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Upload gagal.");
      }

      setUploadedUrl(data.url as string);

      // tampilkan toast sukses sebentar
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        setUploadedUrl(null);
      }, 3000); // 3 detik

      // refresh list
      const listRes = await fetch(`/api/blobs?section=${section}`);
      const listData = await listRes.json();
      if (listRes.ok) {
        setItems(listData.items || []);
      }

      setFile(null);
      setPreview(null);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat upload.";
      setError(message);
    } finally {
      setIsUploading(false);
    }
  };

  // ====== Toggle select satu item ======
  const toggleSelect = (url: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        next.add(url);
      }
      return next;
    });
  };

  // ====== Select all / clear ======
  const toggleSelectAll = () => {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.url)));
    }
  };

  // ====== Buka popup konfirmasi delete ======
  const openConfirmDelete = () => {
    if (!selected.size || isDeleting) return;
    setIsConfirmOpen(true);
  };

  // ====== Eksekusi delete setelah konfirmasi ======
  const performDeleteSelected = async () => {
    if (!selected.size) return;

    setIsDeleting(true);
    setError(null);

    try {
      const urls = Array.from(selected);
      const res = await fetch("/api/blobs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Gagal menghapus gambar.");
      }

      // refresh list
      const listRes = await fetch(`/api/blobs?section=${section}`);
      const listData = await listRes.json();
      if (listRes.ok) {
        setItems(listData.items || []);
      }

      setSelected(new Set());
      setIsConfirmOpen(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghapus.";
      setError(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const sectionLabel = section === "gallery" ? "Gallery" : "Product";
  const selectedCount = selected.size;

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-black flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-6xl rounded-3xl bg-white/5 border border-white/10 shadow-2xl backdrop-blur-lg p-6 md:p-8 space-y-8">
        {/* Header */}
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.25em] text-sky-300/80">
            SITARAN • ADMIN PANEL
          </p>
          <h1 className="mt-2 text-3xl md:text-4xl font-semibold text-white">
            GALLERY AND PRODUCT IMAGE MANAGEMENT
          </h1>
          <p className="mt-1 text-md text-slate-300">
            Upload, lihat, pilih, dan hapus gambar yang tersimpan di Vercel
            Blob Store untuk website utama SITARAN.
          </p>
        </div>

        {/* Pilih section */}
        <div className="grid grid-cols-2 max-w-md mx-auto gap-3">
          <button
            type="button"
            onClick={() => setSection("gallery")}
            className={`rounded-2xl border px-4 py-3 text-md font-medium transition
              ${
                section === "gallery"
                  ? "border-emerald-400 bg-emerald-400/10 text-emerald-100 shadow-lg shadow-emerald-500/20"
                  : "border-slate-600/60 bg-slate-900/50 text-slate-200 hover:border-slate-400"
              }`}
          >
            Gallery
            <p className="mt-1 text-[13px] text-slate-300/80 font-normal">
              Foto suasana, kegiatan, dll.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSection("product")}
            className={`rounded-2xl border px-4 py-3 text-md font-medium transition
              ${
                section === "product"
                  ? "border-amber-400 bg-amber-400/10 text-amber-100 shadow-lg shadow-amber-500/20"
                  : "border-slate-600/60 bg-slate-900/50 text-slate-200 hover:border-slate-400"
              }`}
          >
            Product
            <p className="mt-1 text-[13px] text-slate-300/80 font-normal">
              Foto produk UMKM / katalog.
            </p>
          </button>
        </div>

        {/* FORM UPLOAD */}
        <section className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)] items-start">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-md font-medium text-slate-200 mb-2">
                Pilih file gambar untuk diupload ke{" "}
                <span className="font-semibold">{sectionLabel}</span>
              </label>

              {/* AREA UPLOAD DENGAN DRAG & DROP ⭐ */}
              <label
                className={`flex flex-col items-center justify-center w-full h-32 md:h-36 border-2 border-dashed rounded-2xl cursor-pointer transition
                  ${
                    isDragging
                      ? "border-sky-400 bg-slate-800/80"
                      : "border-slate-600/70 bg-slate-900/40 hover:border-sky-400/80"
                  }`}
                // drag & drop handler
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (!f) return;
                  handleSelectFile(f);
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <span className="text-md text-slate-200 text-center">
                  {file
                    ? file.name
                    : "Click to select an image or drag & drop it here"}
                </span>
                <span className="mt-1 text-[12px] text-slate-400">
                  Recommended jpg / png • &lt; 5 MB
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isUploading || !file}
              className="w-full rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:cursor-not-allowed
                          text-sm font-semibold text-white py-3 shadow-lg shadow-sky-500/30 transition"
            >
              {isUploading
                ? "Mengupload..."
                : file
                ? `Upload ke ${sectionLabel}`
                : "Pilih gambar terlebih dahulu"}
            </button>

            {error && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/40 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
          </form>

          {/* Preview */}
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/50 p-3">
            <p className="text-sm font-medium text-slate-300 mb-2">
              Preview gambar yang akan diupload
            </p>
            <div className="relative h-52 md:h-64 rounded-xl bg-slate-800/70 flex items-center justify-center overflow-hidden">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt="Preview"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <p className="text-xs text-slate-500">
                  Belum ada file yang dipilih.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* LIST GAMBAR */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-white">
                DAFTAR GAMBAR{" "}
                <span className="capitalize">{section}</span>
              </h2>
              <p className="text-md text-slate-400">
                Total: {items.length} file.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                disabled={!items.length}
                className="text-sm rounded-xl border border-slate-600/70 px-3 py-1.5 text-slate-200 hover:border-sky-400/80 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {selected.size === items.length
                  ? "Batal pilih semua"
                  : "Pilih semua"}
              </button>
              <button
                type="button"
                onClick={openConfirmDelete}
                disabled={!selected.size || isDeleting}
                className="text-sm rounded-xl bg-red-500 hover:bg-red-400 disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-3 py-1.5 shadow-lg shadow-red-500/30"
              >
                {isDeleting
                  ? "Menghapus..."
                  : selected.size
                  ? `Hapus (${selected.size})`
                  : "Hapus terpilih"}
              </button>
            </div>
          </div>

          {isLoadingList ? (
            <p className="text-sm text-slate-400">Memuat daftar gambar…</p>
          ) : !items.length ? (
            <p className="text-sm text-slate-500">
              Belum ada gambar di folder {sectionLabel}.
            </p>
          ) : (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => {
                const isChecked = selected.has(item.url);
                const displayName = prettifyName(item.pathname); // ⭐ nama tanpa angka
                return (
                  <div
                    key={item.url}
                    className={`relative rounded-2xl border overflow-hidden cursor-pointer group
                      ${
                        isChecked
                          ? "border-sky-400 bg-sky-400/10"
                          : "border-slate-700/80 bg-slate-900/60 hover:border-sky-400/80"
                      }`}
                    onClick={() => toggleSelect(item.url)}
                  >
                    {/* Checkbox pojok kiri atas */}
                    <div className="absolute top-1.5 left-1.5 z-10">
                      <div
                        className={`h-6 w-6 rounded border text-[9px] flex items-center justify-center
                          ${
                            isChecked
                              ? "border-sky-400 bg-sky-500 text-white"
                              : "border-slate-400 bg-black/40 text-transparent"
                          }`}
                      >
                        ✓
                      </div>
                    </div>

                    {/* Gambar */}
                    <div className="aspect-square bg-slate-800/70 flex items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={displayName} // ⭐ alt juga pakai nama rapi
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>

                    {/* Info kecil di bawah */}
                    <div className="p-2 space-y-1">
                      <p className="text-[14px] text-slate-200 truncate">
                        {displayName} {/* ⭐ tampil tanpa timestamp */}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {(item.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ===== TOAST UPLOAD BERHASIL ===== */}
      {showSuccess && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 px-4 py-3 shadow-xl backdrop-blur-sm text-sm">
          <p className="font-semibold">Upload berhasil 🎉</p>
          <p className="text-xs opacity-80 mt-1">
            Gambar sudah tersimpan di folder {sectionLabel}.
          </p>
        </div>
      )}

      {/* ===== POPUP KONFIRMASI DELETE ===== */}
      {isConfirmOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5">
            <h3 className="text-xl font-semibold text-white mb-2">
              Hapus gambar terpilih?
            </h3>
            <p className="text-md text-slate-300 mb-4">
              Kamu akan menghapus{" "}
              <span className="font-semibold">
                {selectedCount} gambar
              </span>{" "}
              dari folder{" "}
              <span className="font-semibold capitalize">{section}</span>.
              Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="text-sm px-3 py-1.5 rounded-xl border border-slate-600 text-slate-200 hover:border-slate-400"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={performDeleteSelected}
                disabled={isDeleting}
                className="text-sm px-3 py-1.5 rounded-xl bg-red-500 hover:bg-red-400 text-white shadow-lg shadow-red-500/30 disabled:bg-slate-700"
              >
                {isDeleting ? "Menghapus..." : "Ya, hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
