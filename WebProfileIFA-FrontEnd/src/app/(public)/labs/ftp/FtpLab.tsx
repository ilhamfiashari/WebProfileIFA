"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function FtpLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi FTP Dual-Channel Active vs Passive"
      simulations={[{ id: "ftp", label: "Simulasi FTP Dual-Channel" }]}
    />
  );
}
