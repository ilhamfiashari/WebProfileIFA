import "@/data/simulations/lab-heading.css";

import { Suspense, type ReactNode } from "react";
import { LabStandaloneBar } from "./LabStandaloneBar";

export default function LabsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <LabStandaloneBar />
      </Suspense>
      {children}
    </>
  );
}
