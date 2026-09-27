import { getT } from "@/i18n/server";
import type { TFunction } from "@/i18n/translate";
import type { SessionUser } from "@/lib/userSession";
import type { PerwalianAccess } from "@/utils/api";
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
  Download,
  ExternalLink,
  GraduationCap,
  Headphones,
  MessageCircle,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Search,
  UsersRound,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { PerwalianChatPanel } from "./PerwalianChatPanel";
import styles from "./PerwalianDashboard.module.css";
import { PerwalianHistoryDetails, PerwalianHistoryPanel } from "./PerwalianHistory";
import { PerwalianIssueDialog } from "./PerwalianIssueDialog";
import { PerwalianLogout } from "./PerwalianLogout";

type Student = NonNullable<PerwalianAccess["student"]>;

type Props = {
  user: SessionUser;
  student: Student;
  view: "chat" | "history" | "issues" | "guide";
  filter: string;
  guideId: string;
};

/** Rendered only after the server has confirmed an approved allow-list entry. */
export async function PerwalianDashboard({ user, student, view, filter, guideId }: Props) {
  const { t } = await getT();
  const name = user.name?.trim() || student.email.split("@")[0];
  const firstName = name.split(/\s+/)[0];
  const chatAccountId = `${student.nim}:${user.email.trim().toLowerCase()}`;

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
    {
      label: t("Panduan & FAQ"),
      icon: CircleHelp,
      current: view === "guide",
      href: "/perwalian-mhs-ifa?view=guide",
    },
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
                    : view === "guide"
                      ? t("Panduan & FAQ")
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
                  : view === "guide"
                    ? t("Panduan layanan perwalian dan jawaban pertanyaan umum.")
                    : t(
                        "Tanya seputar KRS, jadwal, kurikulum, perwalian, dan informasi akademik lainnya.",
                      )}
            </p>
          </div>
          <div className={styles.topActions}>
            {view === "issues" && <PerwalianIssueDialog />}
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
          <PerwalianHistoryPanel accountId={chatAccountId} filter={filter} />
        ) : view === "issues" ? (
          <IssuesPanel filter={filter} t={t} />
        ) : view === "guide" ? (
          <GuidePanel filter={filter} guideId={guideId} t={t} />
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
                subtitle={t("Tanya sekarang")}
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

            <PerwalianChatPanel
              accountId={chatAccountId}
              userName={name}
              userPicture={user.picture}
            />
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
          <PerwalianHistoryDetails accountId={chatAccountId} />
        ) : view === "issues" ? (
          <IssueDetails t={t} />
        ) : view === "guide" ? (
          <GuideDetails guideId={guideId} t={t} />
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

type GuideEntry = {
  id: string;
  category: string;
  tag: string;
  title: string;
  description: string;
  icon: IconType;
  tone: "blue" | "violet" | "mint" | "peach";
  points: string[];
};

function getGuideEntries(t: TFunction): GuideEntry[] {
  return [
    {
      id: "krs",
      category: "krs",
      tag: "KRS",
      title: t("Panduan Pengisian KRS"),
      description: t("Panduan langkah demi langkah mengisi KRS melalui sistem akademik."),
      icon: ClipboardList,
      tone: "blue",
      points: [
        t("Siapkan daftar mata kuliah sesuai kurikulum dan semester aktif."),
        t("Periksa prasyarat, kuota, serta kemungkinan bentrok jadwal."),
        t("Konsultasikan beban studi dengan dosen wali jika diperlukan."),
        t("Simpan dan periksa kembali status KRS pada sistem akademik resmi."),
      ],
    },
    {
      id: "schedule",
      category: "schedule",
      tag: t("Jadwal"),
      title: t("Cara Melihat Jadwal Kuliah"),
      description: t("Pelajari cara mengecek dan memahami jadwal kuliah yang sudah diambil."),
      icon: CalendarDays,
      tone: "violet",
      points: [
        t("Buka jadwal pada sistem akademik resmi."),
        t("Pastikan kelas, hari, jam, dan ruang sudah sesuai."),
        t("Periksa kembali jadwal setelah ada pengumuman perubahan kelas."),
      ],
    },
    {
      id: "consultation",
      category: "advising",
      tag: t("Perwalian"),
      title: t("Prosedur Konsultasi Dosen Wali"),
      description: t("Panduan melakukan konsultasi dengan dosen wali melalui sistem."),
      icon: UsersRound,
      tone: "mint",
      points: [
        t("Siapkan topik dan data akademik yang ingin dikonsultasikan."),
        t("Gunakan kanal dan jadwal konsultasi yang diumumkan dosen wali."),
        t("Catat hasil konsultasi dan tindak lanjut yang disepakati."),
      ],
    },
    {
      id: "course-change",
      category: "academic",
      tag: t("Akademik"),
      title: t("Aturan Perubahan Mata Kuliah"),
      description: t("Informasi umum mengenai perubahan kelas atau mata kuliah."),
      icon: RefreshCw,
      tone: "peach",
      points: [
        t("Periksa periode perubahan KRS yang berlaku."),
        t("Pastikan perubahan tidak melanggar prasyarat atau batas beban studi."),
        t("Konfirmasikan perubahan melalui sistem akademik dan pihak terkait."),
      ],
    },
  ];
}

function GuidePanel({ filter, guideId, t }: { filter: string; guideId: string; t: TFunction }) {
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "advising", label: t("Perwalian") },
    { value: "academic", label: t("Akademik") },
    { value: "system", label: t("Sistem") },
  ];
  const guides = getGuideEntries(t);
  const visibleGuides =
    filter === "all" ? guides : guides.filter((guide) => guide.category === filter);
  const faqs = [
    {
      question: t("Bagaimana cara mengisi KRS?"),
      answer: t(
        "Gunakan sistem akademik resmi, pilih mata kuliah sesuai kurikulum, periksa prasyarat dan bentrok jadwal, lalu simpan dan pastikan status KRS berhasil.",
      ),
    },
    {
      question: t("Kapan jadwal perwalian dibuka?"),
      answer: t("Ikuti jadwal resmi yang diumumkan program studi, fakultas, atau dosen wali."),
    },
    {
      question: t("Bagaimana jika mata kuliah bentrok?"),
      answer: t(
        "Jangan finalisasi pilihan yang bentrok. Siapkan alternatif kelas dan konsultasikan dengan dosen wali atau bagian akademik.",
      ),
    },
    {
      question: t("Bagaimana melihat chat tersimpan?"),
      answer: t("Buka menu Chat Tersimpan pada dashboard Perwalian."),
    },
    {
      question: t("Apa yang dilakukan jika KRS tidak bisa disimpan?"),
      answer: t(
        "Periksa pesan validasi, koneksi, prasyarat, dan kuota. Jika tetap gagal, simpan bukti kendala dan hubungi bagian akademik.",
      ),
    },
  ];

  return (
    <section className={styles.guidePanel} aria-label={t("Daftar panduan dan FAQ")}>
      <div className={styles.historyToolbar}>
        <div className={styles.historySearch} title={t("Pencarian panduan belum tersedia.")}>
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            disabled
            placeholder={t("Cari panduan atau pertanyaan...")}
            aria-label={t("Cari panduan atau pertanyaan")}
          />
        </div>
        <div className={styles.historyFilters} aria-label={t("Filter panduan")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{ pathname: "/perwalian-mhs-ifa", query: { view: "guide", filter: value } }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.guideSectionHeading}>
        <h2>{t("Panduan Populer")}</h2>
      </div>
      {visibleGuides.length ? (
        <div className={styles.guideGrid}>
          {visibleGuides.map((guide) => {
            const Icon = guide.icon;
            const selected = guide.id === guideId;
            return (
              <article
                key={guide.id}
                className={`${styles.guideCard} ${selected ? styles.guideCardSelected : ""}`}
              >
                <span className={`${styles.guideCardIcon} ${styles[`guideTone${guide.tone}`]}`}>
                  <Icon size={25} aria-hidden="true" />
                </span>
                <div className={styles.guideCardBody}>
                  <h3>{guide.title}</h3>
                  <span className={styles.guideTag}>{guide.tag}</span>
                  <p>{guide.description}</p>
                  <Link
                    href={{
                      pathname: "/perwalian-mhs-ifa",
                      query: { view: "guide", filter, guide: guide.id },
                    }}
                    className={styles.guideOpenButton}
                    aria-current={selected ? "true" : undefined}
                  >
                    {t("Lihat detail")}
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={styles.guideNoResults}>
          <CircleHelp size={28} aria-hidden="true" />
          <p>{t("Belum ada panduan pada kategori ini.")}</p>
        </div>
      )}

      <div className={styles.guideSectionHeading}>
        <h2>{t("Pertanyaan yang Sering Diajukan")}</h2>
      </div>
      <div className={styles.faqList}>
        {faqs.map((faq, index) => (
          <details key={faq.question} className={styles.faqItem} open={index === 0}>
            <summary>
              <span>{index + 1}</span>
              <strong>{faq.question}</strong>
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function GuideDetails({ guideId, t }: { guideId: string; t: TFunction }) {
  const guides = getGuideEntries(t);
  const guide = guides.find((item) => item.id === guideId) ?? guides[0];
  const Icon = guide.icon;

  return (
    <>
      <section id="panduan-detail" className={styles.guideDetailCard}>
        <h2>{t("Detail Panduan / FAQ")}</h2>
        <div className={styles.guideDetailHeading}>
          <span className={`${styles.guideCardIcon} ${styles[`guideTone${guide.tone}`]}`}>
            <Icon size={26} aria-hidden="true" />
          </span>
          <span>
            <strong>{guide.title}</strong>
            <small>{guide.tag}</small>
          </span>
        </div>
        <p className={styles.guideDetailDescription}>{guide.description}</p>
        <h3>{t("Poin Penting dalam Panduan Ini")}</h3>
        <ol className={styles.guidePoints}>
          {guide.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ol>
        <div className={styles.guideDetailActions}>
          <a href="#panduan-detail" className={styles.guidePrimaryAction}>
            <ExternalLink size={16} aria-hidden="true" />
            {t("Buka Panduan")}
          </a>
          <button type="button" disabled title={t("Dokumen PDF belum tersedia.")}>
            <Download size={16} aria-hidden="true" />
            {t("Unduh PDF")}
          </button>
          <Link href="/contact">
            <Headphones size={16} aria-hidden="true" />
            {t("Hubungi Bantuan")}
          </Link>
        </div>
      </section>
      <section className={styles.guideTopicsCard}>
        <h2>{t("Topik Populer")}</h2>
        <div className={styles.guideTopicsList}>
          {[
            { category: "krs", label: "KRS", icon: ClipboardList },
            { category: "schedule", label: t("Jadwal Kuliah"), icon: CalendarDays },
            { category: "advising", label: t("Konsultasi"), icon: UsersRound },
            { category: "system", label: t("Kendala Sistem"), icon: AlertTriangle },
          ].map(({ category, label, icon: TopicIcon }) => (
            <Link
              key={category}
              href={{ pathname: "/perwalian-mhs-ifa", query: { view: "guide", filter: category } }}
            >
              <span>
                <TopicIcon size={16} aria-hidden="true" />
              </span>
              <strong>{label}</strong>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          ))}
        </div>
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
