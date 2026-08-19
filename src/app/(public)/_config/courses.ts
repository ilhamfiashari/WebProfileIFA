export interface CourseInterface {
  id: string;
  name: string;
  code?: string;
  semester?: string;
  description?: string;
}

// TODO: isi dengan data matakuliah yang diampu (nama, kode, semester, deskripsi singkat).
export const courses: CourseInterface[] = [];
