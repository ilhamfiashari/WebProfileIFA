"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function ProtokolAutentikasiLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="CryptoLab — Evolusi Protokol Autentikasi (ap1.0 – ap5.0)"
      simulations={[{ id: "protokol-autentikasi", label: "Evolusi Protokol Autentikasi" }]}
    />
  );
}
