import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  GraduationCap,
  LockKeyhole,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import { getT } from "@/i18n/server";
import type { TFunction } from "@/i18n/translate";
import type { SessionUser } from "@/lib/userSession";
import type { PerwalianAccess } from "@/utils/api";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { PerwalianLogout } from "./PerwalianLogout";
import styles from "./PerwalianDashboard.module.css";

type Student = NonNullable<PerwalianAccess["student"]>;

type Props = {
  user: SessionUser;
  student: Student;
  view: "chat" | "history" | "issues";
  filter: string;
};

/** Rendered only after the server has confirmed an approved allow-list entry. */
export async function PerwalianDashboard({ user, student, view, filter }: Props) {
  const { t } = await getT();
  const name = user.name?.trim() || student.email.split("@")[0];
  const firstName = name.split(/\s+/)[0];

  const navigation = [
    {
      label: t("Chatbot Perwalian"),
      icon: MessageSquare,
      current: view === "chat",
      href: "/perwalian-mhs-ifa",
    },
    {
      label: t("Histori Chat"),
      icon: Clock3,
      current: view === "history" && filter !== "saved",
      href: "/perwalian-mhs-ifa?view=history",
    },
    {
      label: t("Chat Tersimpan"),
      icon: Bookmark,
      current: view === "history" && filter === "saved",
      href: "/perwalian-mhs-ifa?view=history&filter=saved",
    },
    {
      label: t("Kendala Kuliah"),
      icon: AlertTriangle,
      current: view === "issues",
      href: "/perwalian-mhs-ifa?view=issues",
    },
    { label: t("Panduan & FAQ"), icon: CircleHelp },
  ];

  return (
    <div className={styles.dashboard}>
      <aside className={styles.sidebar} aria-label={t("Menu perwalian")}>
        <Link href="/" className={styles.brand} aria-label={t("Kembali ke situs utama")}>
          <Image src="/images/logo.png" alt="IFA" width={965} height={400} priority />
          <span>{t("Perwalian Mahasiswa")}</span>
        </Link>

        <div className={styles.studentCard}>
          <span className={styles.avatar} aria-hidden="true">
            <UserRound size={24} />
          </span>
          <span className={styles.studentCardText}>
            <small>{t("Halo,")}</small>
            <strong>{name}</strong>
            <small>
              {t("NIM")} {student.nim}
            </small>
          </span>
          <ChevronRight size={17} aria-hidden="true" />
        </div>

        <nav className={styles.navigation} aria-label={t("Menu perwalian")}>
          {navigation.map(({ label, icon: Icon, current, href }) =>
            href ? (
              <Link
                key={label}
                href={href}
                className={`${styles.navItem} ${current ? styles.navCurrent : ""}`}
                aria-current={current ? "page" : undefined}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ) : (
              <span
                key={label}
                className={`${styles.navItem} ${styles.navUnavailable}`}
                title={t("Segera hadir")}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </span>
            ),
          )}
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={styles.helpCard}>
            <span className={styles.helpIcon}>
              <GraduationCap size={26} aria-hidden="true" />
            </span>
            <div>
              <strong>{t("Butuh bantuan?")}</strong>
              <p>{t("Layanan konsultasi akan tersedia di halaman ini.")}</p>
            </div>
          </div>
          <PerwalianLogout />
        </div>
      </aside>

      <main id="perwalian-chat" className={styles.main}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.headingRow}>
              <h1>
                {view === "history"
                  ? t("Histori Chat")
                  : view === "issues"
                    ? t("Kendala Kuliah")
                    : t("Chatbot Perwalian")}
              </h1>
              {view === "chat" && (
                <span className={styles.approvedBadge}>
                  <span />
                  {t("Akses disetujui")}
                </span>
              )}
            </div>
            <p>
              {view === "history"
                ? t(
                    "Lihat percakapan sebelumnya, lanjutkan diskusi, atau simpan percakapan penting.",
                  )
                : view === "issues"
                  ? t("Laporkan dan pantau permasalahan akademik atau perkuliahan Anda.")
                  : t(
                      "Tanya seputar KRS, jadwal, kurikulum, perwalian, dan informasi akademik lainnya.",
                    )}
            </p>
          </div>
          <div className={styles.topActions}>
            {view === "issues" && (
              <button
                type="button"
                disabled
                className={styles.newIssueButton}
                title={t("Pelaporan kendala belum tersedia.")}
              >
                <Plus size={18} aria-hidden="true" />
                {t("Laporkan Kendala Baru")}
              </button>
            )}
            <LocaleSwitcher className={styles.localeSwitcher} />
            <span
              className={styles.iconButton}
              title={t("Notifikasi belum tersedia")}
              aria-hidden="true"
            >
              <Bell size={20} />
            </span>
            <span className={styles.mobileLogout}>
              <PerwalianLogout />
            </span>
          </div>
        </header>

        {view === "history" ? (
          <HistoryPanel filter={filter} t={t} />
        ) : view === "issues" ? (
          <IssuesPanel filter={filter} t={t} />
        ) : (
          <section className={styles.chatPanel} aria-label={t("Area chatbot perwalian")}>
            <div className={styles.welcome}>
              <div className={styles.robotFrame}>
                <Image
                  src="/images/perwalian-chatbot-hero.png"
                  alt={t("Asisten chatbot perwalian")}
                  fill
                  sizes="(max-width: 640px) 132px, 180px"
                  className={styles.robotImage}
                  priority
                />
              </div>
              <div className={styles.welcomeBubble}>
                <h2>{t("Halo, {name}!", { name: firstName })} 👋</h2>
                <p>
                  {t(
                    "Selamat datang di Perwalian IFA. Akses akunmu telah disetujui. Ruang konsultasi sedang disiapkan untukmu.",
                  )}
                </p>
              </div>
            </div>

            <div className={styles.sectionLabel}>{t("Layanan perwalian")}</div>
            <div className={styles.quickActions}>
              <QuickAction
                icon={MessageCircle}
                tone="mint"
                title={t("Mulai chat baru")}
                subtitle={t("Segera hadir")}
              />
              <Link href="/perwalian-mhs-ifa?view=history" className={styles.quickActionLink}>
                <QuickAction
                  icon={Clock3}
                  tone="violet"
                  title={t("Lihat histori")}
                  subtitle={t("Buka riwayat")}
                />
              </Link>
              <Link
                href="/perwalian-mhs-ifa?view=history&filter=saved"
                className={styles.quickActionLink}
              >
                <QuickAction
                  icon={Bookmark}
                  tone="blue"
                  title={t("Chat tersimpan")}
                  subtitle={t("Buka riwayat")}
                />
              </Link>
              <Link href="/perwalian-mhs-ifa?view=issues" className={styles.quickActionLink}>
                <QuickAction
                  icon={AlertTriangle}
                  tone="peach"
                  title={t("Laporkan kendala")}
                  subtitle={t("Lihat kendala")}
                />
              </Link>
            </div>

            <div className={styles.emptyConversation}>
              <span className={styles.emptyIcon}>
                <MessageSquare size={25} aria-hidden="true" />
              </span>
              <h2>{t("Ruang chat sedang disiapkan")}</h2>
              <p>
                {t(
                  "Saat layanan chatbot aktif, percakapan dan jawaban perwalian akan muncul di sini.",
                )}
              </p>
            </div>

            <div className={styles.composerArea}>
              <div className={styles.composer}>
                <LockKeyhole size={18} aria-hidden="true" />
                <span>{t("Chatbot akan tersedia segera")}</span>
                <span className={styles.sendButton} aria-hidden="true">
                  <Send size={18} />
                </span>
              </div>
              <p>{t("Dashboard ini hanya untuk mahasiswa yang sudah disetujui.")}</p>
            </div>
          </section>
        )}
      </main>

      <aside className={styles.rightRail} aria-label={t("Ringkasan perwalian")}>
        <div className={styles.semesterCard}>
          <CalendarDays size={20} aria-hidden="true" />
          <span>
            <small>{t("Semester aktif")}</small>
            <strong>{t("Data belum tersedia")}</strong>
          </span>
        </div>

        {view === "history" ? (
          <HistoryDetails t={t} />
        ) : view === "issues" ? (
          <IssueDetails t={t} />
        ) : (
          <>
            <section className={styles.infoCard}>
              <div className={styles.cardHeading}>
                <h2>{t("Informasi Saya")}</h2>
              </div>
              <div className={styles.profileRow}>
                <span className={styles.avatar} aria-hidden="true">
                  <UserRound size={23} />
                </span>
                <span>
                  <strong>{name}</strong>
                  <small>
                    {t("NIM")} {student.nim}
                  </small>
                </span>
              </div>
              <InfoRow
                icon={GraduationCap}
                label={t("Program Studi")}
                value={t("Teknik Informatika")}
              />
              <InfoRow
                icon={BookOpen}
                label={t("Angkatan")}
                value={student.angkatan > 0 ? String(student.angkatan) : t("Data belum tersedia")}
              />
              <InfoRow
                icon={ClipboardList}
                label={t("Jumlah SKS")}
                value={student.sks === null ? t("Data belum tersedia") : String(student.sks)}
              />
              <InfoRow icon={UserRound} label={t("Dosen Wali")} value={t("Data belum tersedia")} />
            </section>

            <SummaryCard
              icon={Bookmark}
              title={t("Chat Tersimpan")}
              message={t("Belum ada chat tersimpan.")}
            />
            <SummaryCard
              icon={ClipboardList}
              title={t("Rekap Konsultasi")}
              message={t("Belum ada rekap konsultasi.")}
            />
            <SummaryCard
              icon={CalendarDays}
              title={t("Jadwal Kuliah")}
              message={t("Data jadwal belum tersedia.")}
            />
          </>
        )}
      </aside>
    </div>
  );
}

type IconType = typeof MessageCircle;

function HistoryPanel({ filter, t }: { filter: string; t: TFunction }) {
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "issues", label: t("Kendala") },
    { value: "saved", label: t("Tersimpan") },
  ];

  return (
    <section className={styles.historyPanel} aria-label={t("Daftar histori chat")}>
      <div className={styles.historyToolbar}>
        <div
          className={styles.historySearch}
          title={t("Pencarian tersedia setelah chatbot aktif.")}
        >
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            disabled
            placeholder={t("Cari percakapan...")}
            aria-label={t("Cari percakapan...")}
          />
        </div>
        <div className={styles.historyFilters} aria-label={t("Filter histori chat")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{
                pathname: "/perwalian-mhs-ifa",
                query: { view: "history", filter: value },
              }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.historySectionHeading}>
        <h2>{filter === "saved" ? t("Chat Tersimpan") : t("Percakapan Saya")}</h2>
        <span>{t("0 percakapan")}</span>
      </div>
      <div className={styles.historyEmpty}>
        <div className={styles.historyEmptyArtwork} aria-hidden="true">
          <MessageSquare size={34} />
        </div>
        <h3>{t("Belum ada riwayat percakapan")}</h3>
        <p>
          {t(
            "Riwayat chat akan muncul di sini setelah layanan chatbot perwalian tersedia dan kamu memulai percakapan.",
          )}
        </p>
        <Link href="/perwalian-mhs-ifa" className={styles.backToChat}>
          <MessageCircle size={17} aria-hidden="true" />
          {t("Kembali ke Chatbot")}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function HistoryDetails({ t }: { t: TFunction }) {
  return (
    <>
      <section className={styles.historyDetailCard} aria-label={t("Detail Riwayat")}>
        <h2>{t("Detail Riwayat")}</h2>
        <div className={styles.historyDetailEmpty}>
          <span className={styles.detailEmptyIcon} aria-hidden="true">
            <MessageSquare size={23} />
          </span>
          <strong>{t("Belum ada percakapan dipilih")}</strong>
          <p>{t("Detail dan ringkasan akan muncul setelah kamu membuka riwayat chat.")}</p>
        </div>
        <div className={styles.historyDetailActions}>
          <button type="button" disabled className={styles.detailPrimary}>
            <MessageCircle size={16} aria-hidden="true" />
            {t("Lanjutkan Chat")}
          </button>
          <button type="button" disabled>
            <Bookmark size={16} aria-hidden="true" />
            {t("Simpan Chat")}
          </button>
          <button type="button" disabled>
            <ClipboardList size={16} aria-hidden="true" />
            {t("Unduh Rekap (PDF)")}
          </button>
        </div>
      </section>
      <section className={styles.historyTopicsCard}>
        <h2>{t("Topik Sering Dicari")}</h2>
        <p>{t("Topik akan terlihat setelah percakapan tersedia.")}</p>
      </section>
    </>
  );
}

function IssuesPanel({ filter, t }: { filter: string; t: TFunction }) {
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "lecturer", label: t("Dosen") },
    { value: "system", label: t("Sistem") },
    { value: "administration", label: t("Administrasi") },
    { value: "resolved", label: t("Selesai") },
  ];

  return (
    <section className={styles.issuesPanel} aria-label={t("Daftar kendala kuliah")}>
      <div className={styles.historyToolbar}>
        <div className={styles.historySearch} title={t("Pencarian kendala belum tersedia.")}>
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            disabled
            placeholder={t("Cari kendala, misalnya KRS atau jadwal...")}
            aria-label={t("Cari kendala")}
          />
        </div>
        <div className={styles.historyFilters} aria-label={t("Filter kendala kuliah")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{
                pathname: "/perwalian-mhs-ifa",
                query: { view: "issues", filter: value },
              }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.issuesSectionHeading}>
        <h2>{t("0 Kendala Kuliah")}</h2>
        <div className={styles.issuesSort}>
          <span>{t("Urutkan:")}</span>
          <button type="button" disabled title={t("Pengurutan tersedia setelah ada laporan.")}>
            {t("Terbaru Dilaporkan")}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.issueEmpty}>
        <span className={styles.issueEmptyIcon} aria-hidden="true">
          <AlertTriangle size={35} />
        </span>
        <h3>{t("Belum ada kendala dilaporkan")}</h3>
        <p>
          {t(
            "Daftar dan perkembangan kendala akan muncul di sini setelah fitur pelaporan tersedia.",
          )}
        </p>
        <span className={styles.issueComingSoon}>{t("Pelaporan kendala belum tersedia.")}</span>
      </div>
    </section>
  );
}

function IssueDetails({ t }: { t: TFunction }) {
  return (
    <>
      <section className={styles.issueDetailCard} aria-label={t("Detail Kendala")}>
        <h2>{t("Detail Kendala")}</h2>
        <div className={styles.issueDetailEmpty}>
          <span className={styles.issueDetailIcon} aria-hidden="true">
            <AlertTriangle size={24} />
          </span>
          <strong>{t("Belum ada kendala dipilih")}</strong>
          <p>{t("Pilih laporan untuk melihat status, kronologi, dan progres penanganannya.")}</p>
        </div>
        <div className={styles.issueDetailSection}>
          <h3>{t("Kronologi")}</h3>
          <p>{t("Kronologi belum tersedia.")}</p>
        </div>
        <div className={styles.issueDetailSection}>
          <h3>{t("Progres Penanganan")}</h3>
          <p>{t("Progres akan muncul setelah kendala dilaporkan.")}</p>
        </div>
        <div className={styles.issueDetailActions}>
          <button type="button" disabled>
            <Paperclip size={16} aria-hidden="true" />
            {t("Tambah Lampiran")}
          </button>
          <button type="button" disabled className={styles.issueMessageButton}>
            <MessageCircle size={16} aria-hidden="true" />
            {t("Kirim Pesan")}
          </button>
          <button type="button" disabled className={styles.issueCloseButton}>
            <Check size={16} aria-hidden="true" />
            {t("Tutup Kendala")}
          </button>
        </div>
      </section>
      <section className={styles.issueSolutionsCard}>
        <h2>{t("Solusi Terkait")}</h2>
        <p>{t("Solusi terkait akan muncul saat panduan tersedia.")}</p>
      </section>
    </>
  );
}

function QuickAction({
  icon: Icon,
  tone,
  title,
  subtitle,
}: {
  icon: IconType;
  tone: "mint" | "violet" | "blue" | "peach";
  title: string;
  subtitle: string;
}) {
  return (
    <div className={`${styles.quickAction} ${styles[tone]}`}>
      <span className={styles.quickIcon}>
        <Icon size={22} aria-hidden="true" />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: IconType; label: string; value: string }) {
  return (
    <div className={styles.infoRow}>
      <span className={styles.infoIcon}>
        <Icon size={19} aria-hidden="true" />
      </span>
      <span>
        <small>{label}</small>
        <strong>{value}</strong>
      </span>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  title,
  message,
}: { icon: IconType; title: string; message: string }) {
  return (
    <section className={styles.summaryCard}>
      <h2>{title}</h2>
      <div>
        <span className={styles.summaryIcon}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <p>{message}</p>
      </div>
    </section>
  );
}
