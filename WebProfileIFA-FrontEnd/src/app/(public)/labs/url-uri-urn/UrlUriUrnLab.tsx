"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function UrlUriUrnLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Visualisasi URI, URL, dan URN Interaktif"
      simulations={[{ id: "uri-url-urn", label: "Visualisasi URI, URL & URN" }]}
    />
  );
}
