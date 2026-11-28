"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function CipherKlasikLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Laboratorium Cipher Klasik — Caesar, Homophonic, Vigenère, dan Playfair"
      simulations={[{ id: "cipher-klasik", label: "Laboratorium Cipher Klasik" }]}
    />
  );
}
