import { ValidPages } from "./constants";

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
    title: "Skills",
    description: "Key skills that define my professional identity.",
    metadata: {
      title: "Skills",
      description:
        "Ilham Firman Ashari's key skills in cybersecurity, IoT, and web/mobile development.",
    },
  },
  projects: {
    title: "Projects",
    description: "Showcasing impactful projects and technical achievements.",
    metadata: {
      title: "Projects",
      description:
        "Ilham Firman Ashari's projects, including Cemtrack and ARTour.",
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
    description: "Professional journey and academic career timeline.",
    metadata: {
      title: "Experience",
      description:
        "Ilham Firman Ashari's professional journey and academic career timeline.",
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
    title: "Courses",
    description: "Courses taught at Institut Teknologi Sumatera (ITERA).",
    metadata: {
      title: "Courses",
      description: "Courses taught by Ilham Firman Ashari at Institut Teknologi Sumatera (ITERA).",
    },
  },
  calendar: {
    title: "Calendar",
    description: "Upcoming schedule and availability.",
    metadata: {
      title: "Calendar",
      description: "Ilham Firman Ashari's upcoming schedule and availability.",
    },
  },
};
