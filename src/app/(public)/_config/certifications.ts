export interface CertificationInterface {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl?: string;
  image?: string;
}

// TODO: isi dengan data sertifikasi asli (nama, penerbit, tahun, link kredensial).
export const certifications: CertificationInterface[] = [];
