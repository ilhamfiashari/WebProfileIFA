import { Icons } from "../_components/common/icons";

export interface skillsInterface {
  name: string;
  description: string;
  rating: number;
  icon: React.ComponentType<{ className?: string }>;
}

export const skillsUnsorted: skillsInterface[] = [
  {
    name: "Cybersecurity & Cryptography",
    description:
      "Research and teaching in steganography, watermarking, and cryptography for secure systems.",
    rating: 5,
    icon: Icons.shield,
  },
  {
    name: "IoT & System Design",
    description:
      "Builds IoT and embedded system prototypes, including smart aquaculture monitoring research at ITERA.",
    rating: 5,
    icon: Icons.cpu,
  },
  {
    name: "Next.js",
    description:
      "Effortlessly builds dynamic apps with routing, layouts, loading UI, and API routes.",
    rating: 5,
    icon: Icons.nextjs,
  },
  {
    name: "NestJS",
    description:
      "Creates scalable and modular backend applications with a progressive Node.js framework.",
    rating: 4,
    icon: Icons.nestjs,
  },
  {
    name: "TypeScript",
    description:
      "Enhances JavaScript with static types, making code more understandable and reliable.",
    rating: 5,
    icon: Icons.typescript,
  },
  {
    name: "JavaScript",
    description:
      "Creates interactive and dynamic web experiences with the versatile scripting language.",
    rating: 5,
    icon: Icons.javascript,
  },
  {
    name: "Flutter",
    description:
      "Builds cross-platform mobile apps, including Cemtrack, a carbon emission tracking app.",
    rating: 5,
    icon: Icons.flutter,
  },
  {
    name: "Dart",
    description: "Powers Flutter mobile app development with a fast, object-oriented language.",
    rating: 5,
    icon: Icons.dart,
  },
  {
    name: "Vite",
    description:
      "Builds location-based AR web experiences, including ARTour, an AR tourism guide for Lampung.",
    rating: 4,
    icon: Icons.vite,
  },
  {
    name: "Bootstrap",
    description: "Quickly creates responsive and appealing web designs using a popular CSS framework.",
    rating: 4,
    icon: Icons.bootstrap,
  },
];

export const skills = skillsUnsorted.slice().sort((a, b) => b.rating - a.rating);

export const featuredSkills = skills.slice(0, 6);
