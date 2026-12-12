import { Icons } from "../_components/common/icons";
import { siteConfig } from "./site";

interface SocialInterface {
  name: string;
  username: string;
  icon: React.ComponentType<{ className?: string }>;
  link: string;
}

export const SocialLinks: SocialInterface[] = [
  {
    name: "GitHub",
    username: "@ilhamfiashari",
    icon: Icons.gitHub,
    link: siteConfig.links.github,
  },
  {
    name: "LinkedIn",
    username: "Ilham Firman Ashari",
    icon: Icons.linkedin,
    link: siteConfig.links.linkedin,
  },
  {
    name: "Instagram",
    username: "@ilhamfirmanashari",
    icon: Icons.instagram,
    link: siteConfig.links.instagram,
  },
  {
    name: "Threads",
    username: "@ilhamfirmanashari",
    icon: Icons.threads,
    link: siteConfig.links.threads,
  },
  {
    name: "Email",
    username: "firman.ashari@if.itera.ac.id",
    icon: Icons.gmail,
    link: "mailto:firman.ashari@if.itera.ac.id",
  },
];
