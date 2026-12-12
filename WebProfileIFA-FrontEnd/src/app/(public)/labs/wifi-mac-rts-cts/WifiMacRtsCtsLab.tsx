"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function WifiMacRtsCtsLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi MAC & Performa Wi-Fi — CSMA/CA, RTS/CTS, Hidden Terminal, dan Rate Anomaly"
      simulations={[{ id: "wifi-mac-rts-cts", label: "MAC & Performa Wi-Fi" }]}
    />
  );
}
