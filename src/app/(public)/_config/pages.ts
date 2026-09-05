import type { ValidPages } from "./constants";

type PagesConfig = {
  [key in ValidPages]: {
    title: string;
    description: string;
    metadata: {
      title: string;
      description: string;
    };
  };
};

export const pagesConfig: PagesConfig = {
  home: {
    title: "Home",
    description: "Welcome to my portfolio website.",
    metadata: {
      title: "Home",
      description: "Ilham Firman Ashari's portfolio website.",
    },
  },
  skills: {
    title: "Interest",
    description: "Research and teaching expertise in computer science and informatics.",
    metadata: {
      title: "Interest",
      description:
        "Ilham Firman Ashari's expertise in cybersecurity, cryptography and blockchain, IoT, system design, and software development.",
    },
  },
  projects: {
    title: "Projects",
    description: "Project showcase coming soon.",
    metadata: {
      title: "Projects",
      description: "Ilham Firman Ashari's project showcase is coming soon.",
    },
  },
  contact: {
    title: "Contact",
    description: "Let's connect and explore collaborations.",
    metadata: {
      title: "Contact",
      description: "Contact Ilham Firman Ashari.",
    },
  },
  blogs: {
    title: "Blogs",
    description: "Writing about software, cybersecurity, and academia.",
    metadata: {
      title: "Blogs",
      description:
        "Ilham Firman Ashari's blog — thoughts on software, cybersecurity, and academia.",
    },
  },
  experience: {
    title: "Experience",
    description: "Experience showcase coming soon.",
    metadata: {
      title: "Experience",
      description: "Ilham Firman Ashari's experience showcase is coming soon.",
    },
  },
  education: {
    title: "Education",
    description: "Academic background and degrees.",
    metadata: {
      title: "Education",
      description: "Ilham Firman Ashari's academic background and degrees.",
    },
  },
  certifications: {
    title: "Certifications",
    description: "Professional certifications and credentials.",
    metadata: {
      title: "Certifications",
      description: "Ilham Firman Ashari's professional certifications and credentials.",
    },
  },
  courses: {
    title: "Teaching History",
    description: "Courses taught at Institut Teknologi Sumatera (ITERA).",
    metadata: {
      title: "Teaching History",
      description: "Courses taught by Ilham Firman Ashari at Institut Teknologi Sumatera (ITERA).",
    },
  },
  calendar: {
    title: "Calendar",
    description: "Monthly professional activities and public schedule.",
    metadata: {
      title: "Calendar",
      description: "Ilham Firman Ashari's monthly professional activities and public schedule.",
    },
  },
  bimbinganSaya: {
    title: "Progress Bimbingan",
    description: "Pantau dan catat progress bimbingan tugas akhir kamu.",
    metadata: {
      title: "Progress Bimbingan",
      description: "Halaman progress bimbingan tugas akhir mahasiswa.",
    },
  },
};
