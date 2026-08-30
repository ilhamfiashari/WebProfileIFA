const API_URL = process.env.API_URL || "http://localhost:3000/api";

type ApiPost = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  tag: string | null;
  publishedAt: string | null;
  createdAt: string;
};

type ApiProject = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string | null;
  link: string | null;
  category: string | null;
  publishedAt: string | null;
  createdAt: string;
};

export type Entry = {
  slug: string;
  content: string;
  metadata: {
    title: string;
    subtitle?: string;
    publishedAt: string;
    summary: string;
    image?: string;
    images: string[];
    tag?: string;
    team: { name: string; role: string; avatar: string; linkedIn: string }[];
    link?: string;
    category?: string;
  };
};

type ApiEducation = {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string | null;
  description: string | null;
};

type ApiSkill = {
  id: string;
  name: string;
  description: string;
  details: string;
  rating: number;
  icon: string;
};

type ApiExperience = {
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
};

type ApiCourse = {
  id: string;
  name: string;
  institution: string | null;
  description: string | null;
  image: string | null;
  classification?: "Wajib" | "Pilihan" | null;
};

type ApiCertification = {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string | null;
  image: string | null;
};

export type EducationEntry = ApiEducation;
export type SkillEntry = ApiSkill;
export type CourseEntry = Omit<ApiCourse, "classification"> & {
  classification: "Wajib" | "Pilihan";
};
export type CertificationEntry = ApiCertification;

export type ExperienceEntry = {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | "Present";
  description: string[];
  achievements: string[];
  skills: string[];
  companyUrl?: string;
  logo?: string;
};

async function apiFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (error) {
    console.error(`Failed to fetch ${API_URL}${path}:`, error);
    return null;
  }
}

function toPostEntry(post: ApiPost): Entry {
  return {
    slug: post.slug,
    content: post.content,
    metadata: {
      title: post.title,
      publishedAt: post.publishedAt || post.createdAt,
      summary: post.summary,
      image: post.image || "",
      images: post.image ? [post.image] : [],
      tag: post.tag || "",
      team: [],
    },
  };
}

function toProjectEntry(project: ApiProject): Entry {
  return {
    slug: project.slug,
    content: project.content,
    metadata: {
      title: project.title,
      publishedAt: project.publishedAt || project.createdAt,
      summary: project.summary,
      image: project.image || "",
      images: project.image ? [project.image] : [],
      team: [],
      link: project.link || "",
      category: project.category || "",
    },
  };
}

export async function getBlogPosts(): Promise<Entry[]> {
  const data = await apiFetch<ApiPost[]>("/posts");
  return (data || []).map(toPostEntry);
}

export async function getBlogPost(slug: string): Promise<Entry | null> {
  const data = await apiFetch<ApiPost>(`/posts/${slug}`);
  return data ? toPostEntry(data) : null;
}

export async function getWorkProjects(): Promise<Entry[]> {
  const data = await apiFetch<ApiProject[]>("/projects");
  return (data || []).map(toProjectEntry);
}

export async function getWorkProject(slug: string): Promise<Entry | null> {
  const data = await apiFetch<ApiProject>(`/projects/${slug}`);
  return data ? toProjectEntry(data) : null;
}

function toExperienceEntry(item: ApiExperience): ExperienceEntry {
  return {
    id: item.id,
    position: item.position,
    company: item.company,
    location: item.location,
    startDate: item.startDate,
    endDate: item.endDate || "Present",
    description: item.description.split("\n").filter(Boolean),
    achievements: item.achievements.split("\n").filter(Boolean),
    skills: item.skills.split("\n").filter(Boolean),
    companyUrl: item.companyUrl || undefined,
    logo: item.logo || undefined,
  };
}

export async function getEducation(): Promise<EducationEntry[]> {
  const data = await apiFetch<ApiEducation[]>("/education");
  return data || [];
}

export async function getSkills(): Promise<SkillEntry[]> {
  const data = await apiFetch<ApiSkill[]>("/skills");
  return data || [];
}

export async function getExperiences(): Promise<ExperienceEntry[]> {
  const data = await apiFetch<ApiExperience[]>("/experience");
  return (data || []).map(toExperienceEntry);
}

export async function getExperienceById(id: string): Promise<ExperienceEntry | null> {
  const data = await apiFetch<ApiExperience>(`/experience/${id}`);
  return data ? toExperienceEntry(data) : null;
}

export async function getCourses(): Promise<CourseEntry[]> {
  const data = await apiFetch<ApiCourse[]>("/courses");
  const seen = new Set<string>();
  const requiredCourseNames = new Set([
    "algoritma dan pemrograman",
    "jaringan komputer",
    "keamanan dalam perangkat lunak",
    "keamanan siber",
    "kriptografi",
    "sistem operasi",
    "pengantar komputer dan software 1",
    "pengantar komputer dan software 2",
    "dasar teknologi digital",
    "pengenalan komputasi",
    "pengenalan prodi teknik informatika",
  ]);

  return (data || [])
    .filter((course) => {
      const normalizedName = course.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
      if (seen.has(normalizedName)) return false;
      seen.add(normalizedName);
      return true;
    })
    .map((course) => {
      const normalizedName = course.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
      return {
        ...course,
        classification:
          course.classification || (requiredCourseNames.has(normalizedName) ? "Wajib" : "Pilihan"),
      };
    });
}

export async function getCertifications(): Promise<CertificationEntry[]> {
  const data = await apiFetch<ApiCertification[]>("/certifications");
  return data || [];
}
