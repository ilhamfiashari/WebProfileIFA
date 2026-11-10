"use client";
import { createContext, useContext, type ReactNode } from "react";
const StudentSchemeContext = createContext("Reguler");
export function StudentSchemeProvider({
  scheme,
  children,
}: { scheme: string; children: ReactNode }) {
  return <StudentSchemeContext.Provider value={scheme}>{children}</StudentSchemeContext.Provider>;
}
export function useStudentScheme() {
  return useContext(StudentSchemeContext);
}
