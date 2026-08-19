export interface ExperienceInterface {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: Date;
  endDate: Date | "Present";
  description: string[];
  achievements: string[];
  skills: string[];
  companyUrl?: string;
  logo?: string;
}

export const experiences: ExperienceInterface[] = [
  {
    id: "itera-lecturer",
    position: "Lecturer, Informatics Engineering",
    company: "Institut Teknologi Sumatera (ITERA)",
    location: "Bandar Lampung, Indonesia",
    startDate: new Date("2019-01-01"),
    endDate: "Present",
    description: [
      "Teaches courses spanning systems programming, web development, cryptography, and network security.",
      "Leads research in cybersecurity and pervasive computing, with grant-funded prototypes in IoT and system security.",
      "Supervises student projects, including Cemtrack (emission tracking) and ARTour (AR tourism).",
    ],
    achievements: [
      "Teaches courses spanning systems programming, web development, cryptography, and network security.",
      "Leads the Cyber Security and Pervasive Computing research lab, with grant-funded research and prototypes in IoT and cybersecurity.",
      "Supervised and built Cemtrack, a Flutter app for real-time vehicle emission monitoring (CO2, CH4, N2O).",
      "Supervised and built ARTour, an augmented reality tourism app for Lampung destinations.",
    ],
    skills: [
      "Cybersecurity",
      "Cryptography",
      "IoT",
      "Network Security",
      "Web Development",
      "Mobile Development",
    ],
    companyUrl: "https://itera.ac.id",
  },
];
