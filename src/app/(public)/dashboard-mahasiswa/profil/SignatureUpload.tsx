"use client";

import { useT } from "@/i18n/client";
import { AlertTriangle, Eraser, ImageOff, PenLine, Save, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "../../_components/ui/button";

const MAX_SIGNATURE_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg"];
type Mode = "upload" | "draw";

/** Crops a drawn signature to the actual ink's bounding box (plus a small
 * margin) before it's saved. Without this, a short signature drawn in the
 * middle of a wide pad would keep the pad's own blank edges as part of the
 * image — which then throws off right-aligning it against the printed name
 * on a generated document, since that aligns the image's own edge, not
 * whatever ink happens to be inside it. */
function trimSignatureCanvas(source: HTMLCanvasElement): HTMLCanvasElement | null {
  const ctx = source.getContext("2d");
  if (!ctx) return null;
  const { width, height } = source;
  const { data } = ctx.getImageData(0, 0, width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      const alpha = data[(py * width + px) * 4 + 3];
      if (alpha > 10) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const margin = 8;
  const cropX = Math.max(0, minX - margin);
  const cropY = Math.max(0, minY - margin);
  const cropWidth = Math.min(width, maxX + margin) - cropX;
  const cropHeight = Math.min(height, maxY + margin) - cropY;
  const trimmed = document.createElement("canvas");
  trimmed.width = cropWidth;
  trimmed.height = cropHeight;
  trimmed.getContext("2d")?.drawImage(source, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  return trimmed;
}

/** A plain pointer-events signature pad: no library, just a 2D canvas drawn
 * at the element's device-pixel size so strokes stay crisp at any DPR. */
function SignaturePad({ onDirtyChange, canvasRef }: {
  onDirtyChange: (dirty: boolean) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}) {
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * ratio;
      canvas.height = rect.height * ratio;
      const ctx = canvas.getContext("2d");
      ctx?.scale(ratio, ratio);
      if (ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#111827";
      }
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [canvasRef]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = pointFromEvent(event);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const last = lastPointRef.current;
    if (!ctx || !last) return;
    const point = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPointRef.current = point;
    onDirtyChange(true);
  };

  const endStroke = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endStroke}
      onPointerLeave={endStroke}
      className="h-40 w-full touch-none rounded-xl border-2 border-dashed border-border bg-white sm:h-48"
    />
  );
}

export function SignatureUpload({ hasSignature }: { hasSignature: boolean }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("upload");
  const [uploaded, setUploaded] = useState(hasSignature);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [cacheBust, setCacheBust] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [canvasDirty, setCanvasDirty] = useState(false);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    };
  }, [previewObjectUrl]);

  const uploadBlob = async (blob: Blob, filename: string) => {
    setError("");
    setUploading(true);
    const localUrl = URL.createObjectURL(blob);
    setPreviewObjectUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return localUrl;
    });
    try {
      const formData = new FormData();
      formData.set("file", blob, filename);
      const response = await fetch("/api/thesis-signature", { method: "POST", body: formData });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(body?.message || "Tanda tangan gagal diunggah."));
      setUploaded(true);
      setCacheBust((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Tanda tangan gagal diunggah."));
    } finally {
      setUploading(false);
    }
  };

  const uploadFile = async (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(t("Format file harus PNG atau JPG."));
      return;
    }
    if (file.size > MAX_SIGNATURE_BYTES) {
      setError(t("Ukuran file maksimal 1 MB."));
      return;
    }
    await uploadBlob(file, file.name);
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setCanvasDirty(false);
  };

  const saveDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const trimmed = trimSignatureCanvas(canvas) ?? canvas;
    trimmed.toBlob((blob) => {
      if (blob) void uploadBlob(blob, "tanda-tangan.png");
    }, "image/png");
  };

  const previewSrc = previewObjectUrl ?? (uploaded ? `/api/thesis-signature?v=${cacheBust}` : null);

  return (
    <div className="mt-6 border-t border-border pt-6">
      <div className="flex items-center gap-2">
        <PenLine className="h-4 w-4 text-primary" />
        <div>
          <h3 className="font-heading text-base text-foreground">{t("Tanda Tangan")}</h3>
          <p className="text-xs text-muted-foreground">
            {t(
              "Unggah atau gambar tanda tangan kamu yang akan digunakan pada dokumen yang dihasilkan sistem, seperti lembar persetujuan seminar.",
            )}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`rounded-lg px-3 py-2 text-center text-xs font-bold transition ${mode === "upload" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
            >
              {t("Unggah File")}
            </button>
            <button
              type="button"
              onClick={() => setMode("draw")}
              className={`rounded-lg px-3 py-2 text-center text-xs font-bold transition ${mode === "draw" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
            >
              {t("Gambar Tanda Tangan")}
            </button>
          </div>

          {mode === "upload" ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition ${dragOver ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <UploadCloud className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-foreground">{t("Seret dan lepas file tanda tangan di sini")}</p>
              <p className="text-xs text-muted-foreground">{t("atau")}</p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className={buttonVariants({ size: "sm" })}
              >
                {uploading ? t("Mengunggah…") : t("Pilih File")}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadFile(file);
                  event.target.value = "";
                }}
              />
              <p className="text-[11px] text-muted-foreground">
                {t("Format PNG/JPG, maksimal 1 MB. Disarankan dengan latar belakang transparan.")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <SignaturePad canvasRef={canvasRef} onDirtyChange={setCanvasDirty} />
              <p className="text-[11px] text-muted-foreground">
                {t("Gambar tanda tangan dengan mouse atau jari, lalu klik Simpan.")}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={clearCanvas}
                  disabled={!canvasDirty || uploading}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  {t("Hapus")}
                </button>
                <button
                  type="button"
                  onClick={saveDrawing}
                  disabled={!canvasDirty || uploading}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 ${buttonVariants({ size: "sm" })}`}
                >
                  <Save className="h-3.5 w-3.5" />
                  {uploading ? t("Menyimpan…") : t("Simpan Tanda Tangan")}
                </button>
              </div>
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex flex-col">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">{t("Pratinjau Tanda Tangan")}</p>
          <div className="flex min-h-32 flex-1 items-center justify-center rounded-xl border border-border bg-muted/40 p-3">
            {previewSrc ? (
              // eslint-disable-next-line @next/next/no-img-element -- dynamic, same-origin preview, not a static asset
              <img
                src={previewSrc}
                alt={t("Pratinjau tanda tangan")}
                className="max-h-28 max-w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                <ImageOff className="h-6 w-6" />
                <p className="text-xs">{t("Belum ada tanda tangan")}</p>
              </div>
            )}
          </div>
          {!previewSrc && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t("Silakan unggah tanda tangan kamu terlebih dahulu.")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
