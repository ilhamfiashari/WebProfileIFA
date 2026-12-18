import { ACTIVITY } from "./activity";
import { ADMIN_EN } from "./admin";
import { ADMIN_UI_EN } from "./admin-ui";
import { ANNOUNCEMENTS } from "./announcements";
import { APPROVAL_LETTER } from "./approval-letter";
import { CALENDAR } from "./calendar";
import { CHATBOT } from "./chatbot";
import { CHATBOT_PENJAMINAN_MUTU } from "./chatbot-penjaminan-mutu";
import { COMMON } from "./common";
import { DASHBOARD } from "./dashboard";
import { DOKUMEN } from "./dokumen";
import { DOKUMEN_BAP } from "./dokumen-bap";
import { ERRORS } from "./errors";
import { JADWAL } from "./jadwal";
import { LAPOR } from "./lapor";
import { LOGBOOK } from "./logbook";
import { MEDIA } from "./media";
import { MESSAGES } from "./messages";
import { PANDUAN } from "./panduan";
import { PAPAN_TUGAS } from "./papan-tugas";
import { PENGATURAN } from "./pengaturan";
import { PERWALIAN } from "./perwalian";
import { PLAGIARISME } from "./plagiarisme";
import { POST_FORM } from "./post-form";
import { PROFIL } from "./profil";
import { PUBLIC_EN } from "./public";
import { RIWAYAT } from "./riwayat";
import { SECURITY } from "./security";
import { SHELL } from "./shell";
import { TOUR } from "./tour";
import { UNUSUAL_LOGIN } from "./unusual-login";

// One flat map (Indonesian source sentence -> English). Split by screen so each
// file stays reviewable; scripts/check-i18n.mjs verifies coverage.
export const EN: Record<string, string> = {
  ...COMMON,
  ...SHELL,
  ...DASHBOARD,
  ...JADWAL,
  ...RIWAYAT,
  ...DOKUMEN,
  ...DOKUMEN_BAP,
  ...LAPOR,
  ...LOGBOOK,
  ...APPROVAL_LETTER,
  ...PLAGIARISME,
  ...PROFIL,
  ...PENGATURAN,
  ...PANDUAN,
  ...PAPAN_TUGAS,
  ...CALENDAR,
  ...MESSAGES,
  ...PUBLIC_EN,
  ...PERWALIAN,
  ...ADMIN_EN,
  ...ACTIVITY,
  ...SECURITY,
  ...MEDIA,
  ...ANNOUNCEMENTS,
  ...CHATBOT,
  ...CHATBOT_PENJAMINAN_MUTU,
  ...ADMIN_UI_EN,
  ...ERRORS,
  ...POST_FORM,
  ...UNUSUAL_LOGIN,
  ...TOUR,
};

// Public site: English source sentences -> Indonesian.
export { ID } from "./id";
