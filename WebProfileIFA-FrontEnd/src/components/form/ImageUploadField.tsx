"use client";

import { useT } from "@/i18n/client";
import { useRef, useState } from "react";
import Label from "./Label";

const MAX_IMAGE_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg"];

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ImageUploadField({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
}) {
  const t = useT();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(t("File harus berformat PNG atau JPG."));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(t("Ukuran file maksimal 1 MB (file ini {v}).", { v: formatFileSize(file.size) }));
      return;
    }

    setError("");
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/uploads/image", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Gambar gagal diunggah"));
      }
      onChange(data.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gambar gagal diunggah"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>

      {value && (
        <div className="mb-2 flex items-center gap-4 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin-only thumbnail, not the public site */}
          <img
            src={value}
            alt=""
            className="h-16 w-16 shrink-0 rounded-lg border border-gray-100 object-cover dark:border-gray-800"
          />
          <div className="flex flex-1 gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="text-sm font-medium text-brand-500 hover:text-brand-600 disabled:opacity-50"
            >
              {uploading ? t("Mengunggah…") : t("Ganti gambar")}
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => onChange("")}
              className="text-sm font-medium text-error-500 hover:text-error-600 disabled:opacity-50"
            >
              {t("Hapus")}
            </button>
          </div>
        </div>
      )}
      <input
        ref={fileInputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg"
        disabled={uploading}
        onChange={handleFileChange}
        className={
          value
            ? "hidden"
            : "block w-full rounded-lg border border-gray-200 text-sm text-gray-500 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-brand-500 hover:file:bg-brand-100 disabled:opacity-50 dark:border-gray-800 dark:text-gray-400 dark:file:bg-brand-500/10 dark:file:text-brand-400"
        }
      />

      {error ? (
        <p className="mt-1 text-sm text-error-500">{error}</p>
      ) : uploading ? (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("Mengunggah gambar…")}</p>
      ) : (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {hint || t("PNG atau JPG, maksimal 1 MB.")}
        </p>
      )}
    </div>
  );
}
