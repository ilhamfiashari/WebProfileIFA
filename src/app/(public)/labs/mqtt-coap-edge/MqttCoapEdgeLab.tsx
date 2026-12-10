"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function MqttCoapEdgeLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Protokol IoT MQTT, CoAP & Kontinum Edge–Fog–Cloud"
      simulations={[{ id: "mqtt-coap-edge", label: "MQTT, CoAP & Edge" }]}
    />
  );
}
