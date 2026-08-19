export interface EducationInterface {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  description?: string;
}

export const education: EducationInterface[] = [
  {
    id: "itb",
    institution: "Institut Teknologi Bandung (ITB)",
    degree: "Master's Degree (M.T.)",
    field: "Computer Science",
    location: "Bandung, Indonesia",
  },
  {
    id: "undip",
    institution: "Universitas Diponegoro (UNDIP)",
    degree: "Bachelor's Degree (S.Kom.)",
    field: "Computer Science",
    location: "Semarang, Indonesia",
  },
];
