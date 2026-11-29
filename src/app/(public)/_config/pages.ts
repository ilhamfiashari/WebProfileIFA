import { msg } from "@/i18n/translate";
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
  about: {
    title: msg("About"),
    description: msg("Research and teaching expertise in computer science and informatics."),
    metadata: {
      title: msg("About"),
      description: msg("Ilham Firman Ashari — Informatics lecturer at Institut Teknologi Sumatera (ITERA), working on cybersecurity, IoT, and web/mobile development. Explore his writing and academic profile."),
    },
  },
  home: {
    title: msg("Home"),
    description: msg("Welcome to my portfolio website."),
    metadata: {
      title: msg("Cybersecurity & Computer Networks"),
      description: msg(
        "Ilham Firman Ashari, Informatics lecturer at ITERA. Explore cybersecurity, computer networks, Internet of Things (IoT), and interactive labs.",
      ),
    },
  },
  skills: {
    title: msg("Interest"),
    description: msg("Research and teaching expertise in computer science and informatics."),
    metadata: {
      title: msg("Interest"),
      description: msg(
        "Ilham Firman Ashari's expertise in cybersecurity, cryptography and blockchain, IoT, system design, and software development.",
      ),
    },
  },
  projects: {
    title: msg("Projects"),
    description: msg("Project showcase coming soon."),
    metadata: {
      title: msg("Projects"),
      description: msg("Ilham Firman Ashari's project showcase is coming soon."),
    },
  },
  contact: {
    title: msg("Contact"),
    description: msg("Let's connect and explore collaborations."),
    metadata: {
      title: msg("Contact"),
      description: msg(
        "Get in touch with Ilham Firman Ashari for collaborations, research, teaching, and academic inquiries.",
      ),
    },
  },
  blogs: {
    title: msg("Blogs"),
    description: msg("Writing about software, cybersecurity, and academia."),
    metadata: {
      title: msg("Blogs"),
      description: msg(
        "Ilham Firman Ashari's blog — thoughts on software, cybersecurity, and academia.",
      ),
    },
  },
  experience: {
    title: msg("Experience"),
    description: msg("Experience showcase coming soon."),
    metadata: {
      title: msg("Experience"),
      description: msg("Ilham Firman Ashari's experience showcase is coming soon."),
    },
  },
  education: {
    title: msg("Education"),
    description: msg("Academic background and degrees."),
    metadata: {
      title: msg("Education"),
      description: msg("Ilham Firman Ashari's academic background and degrees."),
    },
  },
  certifications: {
    title: msg("Certifications"),
    description: msg("Professional certifications and credentials."),
    metadata: {
      title: msg("Certifications"),
      description: msg("Ilham Firman Ashari's professional certifications and credentials."),
    },
  },
  courses: {
    title: msg("Teaching History"),
    description: msg("Courses taught at Institut Teknologi Sumatera (ITERA)."),
    metadata: {
      title: msg("Teaching History"),
      description: msg(
        "Courses taught by Ilham Firman Ashari at Institut Teknologi Sumatera (ITERA).",
      ),
    },
  },
  calendar: {
    title: msg("Calendar"),
    description: msg("Monthly professional activities and public schedule."),
    metadata: {
      title: msg("Calendar"),
      description: msg(
        "Ilham Firman Ashari's monthly professional activities and public schedule.",
      ),
    },
  },
  bimbinganSaya: {
    title: msg("Progress Bimbingan"),
    description: msg("Pantau dan catat progress bimbingan tugas akhir kamu."),
    metadata: {
      title: msg("Progress Bimbingan"),
      description: msg("Halaman progress bimbingan tugas akhir mahasiswa."),
    },
  },
};
