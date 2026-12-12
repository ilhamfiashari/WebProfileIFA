"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function HttpCookiesLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Cookies HTTP Stateless & Cookie Expired"
      simulations={[{ id: "http-cookies", label: "Simulasi HTTP Cookies" }]}
    />
  );
}
