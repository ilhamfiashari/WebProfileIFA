"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, Paperclip, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useT } from "@/i18n/client";
import styles from "./PerwalianDashboard.module.css";

// Mirrors the backend's multer limit and mimetype allow-list; the server
// re-checks both (plus the file's magic bytes), this only saves a round trip.
const MAX_ATTACHMENT_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "application/pdf"];

export function PerwalianIssueDialog() {
  const t = useT();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setFile(null);
    setFileError("");
    setError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const pickFile = (picked: File | undefined) => {
    setFileError("");
    if (!picked) {
      setFile(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      setFileError(t("Tipe file tidak didukung. Gunakan PNG, JPG, atau PDF."));
    } else if (picked.size > MAX_ATTACHMENT_BYTES) {
      setFileError(t("Ukuran lampiran maksimal 1 MB."));
    } else {
      setFile(picked);
      return;
    }
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const submit = async (form: HTMLFormElement) => {
    setSubmitting(true);
    setError("");
    const data = new FormData(form);
    data.delete("attachment");
    if (file) data.set("attachment", file, file.name);
    try {
      const res = await fetch("/api/perwalian/issues", { method: "POST", body: data });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          res.status === 413
            ? t("Ukuran lampiran maksimal 1 MB.")
            : t(
                typeof body?.message === "string"
                  ? body.message
                  : "Laporan gagal dikirim. Coba lagi.",
              ),
        );
      }
      form.reset();
      reset();
      setOpen(false);
      router.push(`/perwalian-mhs-ifa?view=issues${body?.id ? `&issue=${body.id}` : ""}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Laporan gagal dikirim. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className={styles.newIssueButton}>
          <span aria-hidden="true">+</span>
          {t("Laporkan Kendala Baru")}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className={styles.issueDialogOverlay} />
        <Dialog.Content className={styles.issueDialogContent}>
          <div className={styles.issueDialogHeader}>
            <span className={styles.issueDialogIcon} aria-hidden="true">
              <AlertTriangle size={24} />
            </span>
            <div>
              <Dialog.Title>{t("Laporkan Kendala Baru")}</Dialog.Title>
              <Dialog.Description>
                {t("Jelaskan kendala akademik atau perkuliahan yang sedang kamu alami.")}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button type="button" className={styles.issueDialogClose} aria-label={t("Tutup")}>
                <X size={19} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form
            className={styles.issueDialogForm}
            onSubmit={(event) => {
              event.preventDefault();
              if (!submitting) void submit(event.currentTarget);
            }}
          >
            <div className={styles.issueDialogGrid}>
              <label>
                <span>{t("Kategori Kendala")}</span>
                <select name="category" defaultValue="" required>
                  <option value="" disabled>
                    {t("Pilih kategori")}
                  </option>
                  <option value="krs">{t("KRS")}</option>
                  <option value="schedule">{t("Jadwal")}</option>
                  <option value="lecturer">{t("Dosen")}</option>
                  <option value="system">{t("Sistem")}</option>
                  <option value="administration">{t("Administrasi")}</option>
                </select>
              </label>

              <label>
                <span>{t("Prioritas")}</span>
                <select name="priority" defaultValue="medium" required>
                  <option value="low">{t("Rendah")}</option>
                  <option value="medium">{t("Sedang")}</option>
                  <option value="high">{t("Tinggi")}</option>
                </select>
              </label>
            </div>

            <label>
              <span>{t("Judul Kendala")}</span>
              <input
                name="title"
                type="text"
                required
                minLength={5}
                maxLength={120}
                placeholder={t("Contoh: KRS tidak bisa disimpan")}
              />
            </label>

            <label>
              <span>{t("Ceritakan Kendala")}</span>
              <textarea
                name="description"
                required
                minLength={20}
                maxLength={2000}
                rows={6}
                placeholder={t(
                  "Tuliskan kronologi, pesan kesalahan, dan langkah yang sudah kamu coba.",
                )}
              />
              <small>{t("Jangan cantumkan kata sandi atau kode verifikasi.")}</small>
            </label>

            <div className={styles.issueAttachmentBox}>
              <Paperclip size={19} aria-hidden="true" />
              <div>
                <strong>{file ? file.name : t("Lampiran (opsional)")}</strong>
                {fileError ? (
                  <p className={styles.issueAttachmentError} role="alert">
                    {fileError}
                  </p>
                ) : (
                  <p>{t("Format PNG, JPG, atau PDF. Maksimal 1 MB.")}</p>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                name="attachment"
                accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                className={styles.srOnly}
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => pickFile(event.target.files?.[0])}
              />
              <div className={styles.issueAttachmentActions}>
                {file && (
                  <button type="button" onClick={reset} disabled={submitting}>
                    {t("Hapus")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={submitting}
                >
                  {file ? t("Ganti File") : t("Pilih File")}
                </button>
              </div>
            </div>

            <div className={styles.issuePrivacyNote}>
              <AlertTriangle size={17} aria-hidden="true" />
              <p>
                {t(
                  "Laporan hanya boleh memuat informasi yang diperlukan untuk membantu penyelesaian kendala.",
                )}
              </p>
            </div>

            {error && (
              <p className={styles.issueDialogError} role="alert">
                {error}
              </p>
            )}

            <div className={styles.issueDialogFooter}>
              <Dialog.Close asChild>
                <button type="button" className={styles.issueDialogCancel} disabled={submitting}>
                  {t("Batal")}
                </button>
              </Dialog.Close>
              <button type="submit" className={styles.issueDialogSubmit} disabled={submitting}>
                <Send size={16} aria-hidden="true" />
                {submitting ? t("Mengirim…") : t("Kirim Laporan")}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
