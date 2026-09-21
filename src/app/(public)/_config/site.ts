import { msg } from "@/i18n/translate";
export const siteConfig = {
  name: msg("Ilham Firman Ashari — Informatics Lecturer"),
  authorName: "Ilham Firman Ashari",
  username: "ilhamfiashari",
  description: msg(
    "Ilham Firman Ashari — Informatics lecturer at Institut Teknologi Sumatera (ITERA), working on cybersecurity, IoT, and web/mobile development. Explore his writing and academic profile.",
  ),
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001",
  links: {
    github: "https://github.com/ilhamfiashari",
    linkedin: "https://www.linkedin.com/in/ilham-firman-ashari-7057761ab/",
    instagram: "https://www.instagram.com/ilhamfirmanashari",
    threads: "https://www.threads.net/@ilhamfirmanashari",
  },
  ogImage: "/images/ilham.JPG",
  keywords: [
    "Ilham Firman Ashari",
    "Informatics Lecturer",
    "ITERA",
    "Institut Teknologi Sumatera",
    "Cybersecurity",
    "Pervasive Computing",
    "IoT",
    "Flutter Developer",
    "Next.js Developer",
    "NestJS",
    "Software Engineer",
  ],
};
