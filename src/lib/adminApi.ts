import "server-only";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type AdminPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tag: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminEducation = {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string | null;
  description: string | null;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminSkill = {
  id: string;
  name: string;
  description: string;
  details: string;
  rating: number;
  icon: string;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminExperience = {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  description: string;
  achievements: string;
  skills: string;
  companyUrl: string | null;
  logo: string | null;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminCourse = {
  id: string;
  name: string;
  institution: string | null;
  description: string | null;
  image: string | null;
  classification: "Wajib" | "Pilihan";
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminCertification = {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string | null;
  image: string | null;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminScheduleActivity = {
  id: string;
  title: string;
  category: "Perkuliahan" | "Praktikum" | "Rapat" | "Bimbingan" | "Seminar TA" | "Lainnya";
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  className: string | null;
  location: string | null;
  startDate: string;
  recurrenceWeeks: number;
  order: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

async function adminGet<T>(token: string, path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export function listAllPosts(token: string) {
  return adminGet<AdminPost[]>(token, "/posts/admin/all").then((r) => r ?? []);
}

export function getPostAny(token: string, slug: string) {
  return adminGet<AdminPost>(token, `/posts/admin/${encodeURIComponent(slug)}`);
}

export function listAllProjects(token: string) {
  return adminGet<AdminProject[]>(token, "/projects/admin/all").then((r) => r ?? []);
}

export function getProjectAny(token: string, slug: string) {
  return adminGet<AdminProject>(token, `/projects/admin/${encodeURIComponent(slug)}`);
}

export function listMessages(token: string) {
  return adminGet<ContactMessage[]>(token, "/contact").then((r) => r ?? []);
}

export function listAllEducation(token: string) {
  return adminGet<AdminEducation[]>(token, "/education/admin/all").then((r) => r ?? []);
}

export function getEducationAny(token: string, id: string) {
  return adminGet<AdminEducation>(token, `/education/admin/${encodeURIComponent(id)}`);
}

export function listAllSkills(token: string) {
  return adminGet<AdminSkill[]>(token, "/skills/admin/all").then((r) => r ?? []);
}

export function getSkillAny(token: string, id: string) {
  return adminGet<AdminSkill>(token, `/skills/admin/${encodeURIComponent(id)}`);
}

export function listAllExperience(token: string) {
  return adminGet<AdminExperience[]>(token, "/experience/admin/all").then((r) => r ?? []);
}

export function getExperienceAny(token: string, id: string) {
  return adminGet<AdminExperience>(token, `/experience/admin/${encodeURIComponent(id)}`);
}

export function listAllCourses(token: string) {
  return adminGet<AdminCourse[]>(token, "/courses/admin/all").then((r) => r ?? []);
}

export function getCourseAny(token: string, id: string) {
  return adminGet<AdminCourse>(token, `/courses/admin/${encodeURIComponent(id)}`);
}

export function listAllCertifications(token: string) {
  return adminGet<AdminCertification[]>(token, "/certifications/admin/all").then((r) => r ?? []);
}

export function getCertificationAny(token: string, id: string) {
  return adminGet<AdminCertification>(token, `/certifications/admin/${encodeURIComponent(id)}`);
}

export function listAllScheduleActivities(token: string) {
  return adminGet<AdminScheduleActivity[]>(token, "/schedule-activities/admin/all").then(
    (result) => result ?? [],
  );
}

export function getScheduleActivityAny(token: string, id: string) {
  return adminGet<AdminScheduleActivity>(
    token,
    `/schedule-activities/admin/${encodeURIComponent(id)}`,
  );
}
