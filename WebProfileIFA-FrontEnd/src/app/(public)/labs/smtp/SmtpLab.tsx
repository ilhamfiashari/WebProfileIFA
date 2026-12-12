"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function SmtpLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi SMTP Alur Pengiriman Pesan"
      simulations={[{ id: "smtp", label: "Simulasi SMTP" }]}
    />
  );
}
