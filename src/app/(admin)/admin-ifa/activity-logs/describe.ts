import {
  ACTION_LABELS,
  type ActivityItem,
  ENTITY_LABELS,
  LOGIN_METHODS,
  VERB_LABELS,
} from "./labels";

export type Translate = (source: string, vars?: Record<string, string | number>) => string;

/** "Login berhasil", or "Tambah post" for a "<record>.<verb>" action. */
export function activityTitle(item: ActivityItem, t: Translate) {
  const fixed = ACTION_LABELS[item.action];
  if (fixed) return t(fixed);
  const [entity, verb] = item.action.split(".");
  const verbLabel = VERB_LABELS[verb];
  const entityLabel = ENTITY_LABELS[entity];
  if (verbLabel && entityLabel) return `${t(verbLabel)} ${t(entityLabel)}`;
  return item.action;
}

export function activityDetail(item: ActivityItem, t: Translate) {
  // The admin signs in with a short username; every other principal (dosen,
  // mahasiswa, or any other visitor) is identified by their Google email —
  // that's also the only way they ever sign in, so the wording differs.
  const isSiteUser = item.actor.includes("@");
  switch (item.action) {
    case "auth.login_success": {
      if (isSiteUser) return t("Login ke situs dengan Google");
      const method = item.detail ? LOGIN_METHODS[item.detail] : undefined;
      return method
        ? t("Login ke admin panel lewat {method}", { method: t(method) })
        : t("Login ke admin panel");
    }
    case "auth.login_failed":
      return t("Password salah");
    case "auth.logout":
      return isSiteUser ? t("Keluar dari situs") : t("Keluar dari admin panel");
    case "activityLog.exported":
      return t("Mengunduh log aktivitas ({detail})", { detail: item.detail ?? "" });
    default:
      break;
  }
  if (item.detail && item.category === "security") return item.detail;
  const entity = item.targetType ? ENTITY_LABELS[item.targetType] : undefined;
  if (entity && item.targetId) return `${t(entity)}: ${item.targetId}`;
  return entity ? t(entity) : (item.detail ?? "—");
}
