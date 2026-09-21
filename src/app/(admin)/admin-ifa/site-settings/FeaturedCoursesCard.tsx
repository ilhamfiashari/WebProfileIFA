"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useState } from "react";

const SLOTS = 3;
const NONE = "";

/** Which courses the home page's "Teaching History" section shows, in order. */
export function FeaturedCoursesCard({
  courses,
  initial,
}: {
  courses: { id: string; name: string }[];
  initial: string[];
}) {
  const t = useT();
  const [picked, setPicked] = useState<string[]>(
    Array.from({ length: SLOTS }, (_, index) => initial[index] ?? NONE),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const choose = (slot: number, id: string) => {
    setSaved(false);
    setPicked((current) => {
      // A course can only sit in one slot: choosing it elsewhere moves it.
      const next = current.map((value) => (id !== NONE && value === id ? NONE : value));
      next[slot] = id;
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/admin/site-settings/featured-courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: picked.filter((id) => id !== NONE) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save."));
      }
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">
          {t("Featured courses on the home page")}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Pick up to three courses to show in the Teaching History section, in order. Leave all empty to use the default picks.",
          )}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Error")} message={error} />}
      {saved && (
        <Alert variant="success" title={t("Saved")} message={t("Featured courses updated.")} />
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {picked.map((value, slot) => (
          <div key={slot}>
            <label
              htmlFor={`featured-course-${slot}`}
              className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400"
            >
              {t("Course {n}", { n: slot + 1 })}
            </label>
            <select
              id={`featured-course-${slot}`}
              value={value}
              onChange={(e) => choose(slot, e.target.value)}
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value={NONE}>{t("— None —")}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div>
        <Button type="button" size="sm" loading={saving} onClick={save}>
          {t("Save")}
        </Button>
      </div>
    </div>
  );
}
