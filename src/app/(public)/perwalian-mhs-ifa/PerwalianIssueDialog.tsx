"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, Paperclip, Send, X } from "lucide-react";
import { useState } from "react";
import { useT } from "@/i18n/client";
import styles from "./PerwalianDashboard.module.css";

export function PerwalianIssueDialog() {
  const t = useT();
  const [notice, setNotice] = useState("");

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (!open) setNotice("");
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
              setNotice(
                t(
                  "Formulir sudah lengkap, tetapi laporan belum dikirim karena layanan penyimpanan masih disiapkan.",
                ),
              );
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
                <strong>{t("Lampiran (opsional)")}</strong>
                <p>{t("Lampiran akan tersedia setelah layanan penyimpanan laporan aktif.")}</p>
              </div>
              <button type="button" disabled>
                {t("Pilih File")}
              </button>
            </div>

            <div className={styles.issuePrivacyNote}>
              <AlertTriangle size={17} aria-hidden="true" />
              <p>
                {t(
                  "Laporan hanya boleh memuat informasi yang diperlukan untuk membantu penyelesaian kendala.",
                )}
              </p>
            </div>

            {notice && (
              <p className={styles.issueDialogNotice} role="status">
                {notice}
              </p>
            )}

            <div className={styles.issueDialogFooter}>
              <Dialog.Close asChild>
                <button type="button" className={styles.issueDialogCancel}>
                  {t("Batal")}
                </button>
              </Dialog.Close>
              <button type="submit" className={styles.issueDialogSubmit}>
                <Send size={16} aria-hidden="true" />
                {t("Kirim Laporan")}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
