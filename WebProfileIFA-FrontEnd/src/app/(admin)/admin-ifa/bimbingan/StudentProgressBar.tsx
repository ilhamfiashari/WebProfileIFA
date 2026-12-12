// A student's progress at a glance, in two layers: the light bar is how many
// bimbingan sessions they have really had (so a student who has been supervised
// shows something even before a chapter is approved), the solid bar on top is
// the share of the thesis the dosen has approved.
const SESSIONS_FOR_FULL_BAR = 8;

export function StudentProgressBar({
  percent,
  sessions,
  className = "h-2 w-full",
}: {
  percent: number;
  sessions: number;
  className?: string;
}) {
  const sessionPercent = Math.min(100, (sessions / SESSIONS_FOR_FULL_BAR) * 100);
  return (
    <div
      className={`relative overflow-hidden rounded-full bg-gray-100 dark:bg-white/5 ${className}`}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-brand-200 dark:bg-brand-500/30"
        style={{ width: `${sessionPercent}%` }}
      />
      <div
        className={`absolute inset-y-0 left-0 rounded-full ${percent >= 100 ? "bg-success-500" : "bg-brand-500"}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
