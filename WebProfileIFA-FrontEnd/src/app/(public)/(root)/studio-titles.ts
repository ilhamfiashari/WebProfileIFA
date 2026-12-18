export const titles = {
  networks: ["Jaringan Komputer", "Computer Networks"],
  python: ["Keamanan Siber dengan Python", "Cybersecurity with Python"],
  learning: ["Pembelajaran Mesin", "Machine Learning"],
} as const;

export type Subject = keyof typeof titles;
