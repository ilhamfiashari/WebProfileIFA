"use client";

export type DiagramId =
  | "net-layers"
  | "net-cidr"
  | "net-dns"
  | "net-routing"
  | "net-tcp"
  | "net-mqtt"
  | "sec-cia"
  | "sec-hash"
  | "sec-hmac"
  | "sec-aead"
  | "sec-audit"
  | "ml-supervised"
  | "ml-ols"
  | "ml-split"
  | "ml-confusion"
  | "ml-regularization";

export function StudioBookDiagram({
  id,
  en,
  className,
}: {
  id: DiagramId;
  en: boolean;
  className?: string;
}) {
  const mono = 'ui-monospace, "SFMono-Regular", Menlo, monospace';
  const sans = "var(--font-sans), system-ui, sans-serif";

  switch (id) {
    case "net-layers":
      return (
        <svg
          viewBox="0 0 380 148"
          className={className}
          role="img"
          aria-label={en ? "TCP/IP Encapsulation Diagram" : "Diagram Enkapsulasi TCP/IP"}
        >
          <rect x="6" y="6" width="368" height="136" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          {[
            {
              y: 18,
              w: 120,
              x: 18,
              label: en ? "Application" : "Aplikasi",
              pdu: "Data",
              color: "#265775",
            },
            {
              y: 48,
              w: 160,
              x: 18,
              label: en ? "Transport (TCP)" : "Transpor (TCP)",
              pdu: "TCP | Data",
              color: "#2f6b8f",
            },
            {
              y: 78,
              w: 210,
              x: 18,
              label: en ? "Network (IP)" : "Jaringan (IP)",
              pdu: "IP | TCP | Data",
              color: "#3d7ea3",
            },
            {
              y: 108,
              w: 268,
              x: 18,
              label: en ? "Link (Ethernet)" : "Tautan (Ethernet)",
              pdu: "ETH | IP | TCP | Data | FCS",
              color: "#508fb3",
            },
          ].map((row) => (
            <g key={row.y}>
              <rect x={row.x} y={row.y} width="96" height="22" rx="4" fill={row.color} />
              <text
                x={row.x + 48}
                y={row.y + 14.5}
                textAnchor="middle"
                fill="#fffdf8"
                fontSize="9.5"
                fontFamily={sans}
                fontWeight="600"
              >
                {row.label}
              </text>
              <line
                x1="118"
                y1={row.y + 11}
                x2="132"
                y2={row.y + 11}
                stroke="#8f7d65"
                strokeWidth="1.2"
              />
              <rect
                x="136"
                y={row.y}
                width={row.w - 40}
                height="22"
                rx="4"
                fill="#fffdf8"
                stroke={row.color}
                strokeWidth="1.3"
              />
              <text
                x={136 + (row.w - 40) / 2}
                y={row.y + 14.5}
                textAnchor="middle"
                fill="#2d241b"
                fontSize="9.5"
                fontFamily={mono}
              >
                {row.pdu}
              </text>
            </g>
          ))}
          <text x="364" y="135" textAnchor="end" fill="#7c6951" fontSize="8.5" fontFamily={sans}>
            {en ? "Header added per layer" : "Header ditambah tiap lapis"}
          </text>
        </svg>
      );

    case "net-cidr":
      return (
        <svg
          viewBox="0 0 380 140"
          className={className}
          role="img"
          aria-label={en ? "IPv4 CIDR /26 Subnet Blocks" : "Diagram Blok Subnet IPv4 /26"}
        >
          <rect x="6" y="6" width="368" height="128" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          <text x="20" y="26" fill="#265775" fontSize="10" fontFamily={sans} fontWeight="700">
            192.0.2.0/24 →{" "}
            {en
              ? "Split into four /26 subnets (64 IPs each)"
              : "Dibagi menjadi 4 subnet /26 (masing-masing 64 IP)"}
          </text>
          {[
            { x: 18, range: ".0 – .63", tag: "Subnet 0", active: false },
            { x: 106, range: ".64 – .127", tag: en ? "Sensor .70" : "Sensor .70", active: true },
            {
              x: 194,
              range: ".128 – .191",
              tag: en ? "Server .130" : "Server .130",
              active: false,
            },
            { x: 282, range: ".192 – .255", tag: "Subnet 3", active: false },
          ].map((b) => (
            <g key={b.x}>
              <rect
                x={b.x}
                y="38"
                width="80"
                height="52"
                rx="6"
                fill={b.active ? "#265775" : "#fffdf8"}
                stroke={b.active ? "#265775" : "#b8a78c"}
                strokeWidth="1.4"
              />
              <text
                x={b.x + 40}
                y="59"
                textAnchor="middle"
                fill={b.active ? "#fffdf8" : "#2e251c"}
                fontSize="10.5"
                fontFamily={mono}
                fontWeight="700"
              >
                {b.range}
              </text>
              <text
                x={b.x + 40}
                y="77"
                textAnchor="middle"
                fill={b.active ? "#dbeeff" : "#6c5b47"}
                fontSize="9"
                fontFamily={sans}
              >
                {b.tag}
              </text>
            </g>
          ))}
          <rect x="18" y="100" width="344" height="24" rx="5" fill="#efe6d3" stroke="#cbbca1" />
          <text
            x="190"
            y="115.5"
            textAnchor="middle"
            fill="#3a2f22"
            fontSize="9.5"
            fontFamily={mono}
          >
            .64 = Network · .65–.126 = {en ? "62 usable hosts" : "62 host aktif"} · .127 = Broadcast
          </text>
        </svg>
      );

    case "net-dns":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "DNS Recursive and Iterative Resolution"
              : "Diagram Resolusi DNS Rekursif dan Iteratif"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          <rect x="18" y="54" width="66" height="36" rx="6" fill="#265775" />
          <text
            x="51"
            y="75"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="10"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Client" : "Klien"}
          </text>
          <rect
            x="134"
            y="54"
            width="82"
            height="36"
            rx="6"
            fill="#fffdf8"
            stroke="#265775"
            strokeWidth="1.6"
          />
          <text
            x="175"
            y="70"
            textAnchor="middle"
            fill="#265775"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            Resolver
          </text>
          <text x="175" y="82" textAnchor="middle" fill="#6d5c48" fontSize="8.5" fontFamily={mono}>
            Cache + TTL
          </text>
          {[
            { y: 18, label: "Root (.)" },
            { y: 57, label: "TLD (.id)" },
            { y: 96, label: en ? "Authoritative" : "Otoritatif" },
          ].map((srv, idx) => (
            <g key={srv.y}>
              <rect
                x="274"
                y={srv.y}
                width="88"
                height="28"
                rx="6"
                fill="#fffdf8"
                stroke="#9e8c72"
                strokeWidth="1.3"
              />
              <text
                x="318"
                y={srv.y + 17.5}
                textAnchor="middle"
                fill="#332b20"
                fontSize="9.5"
                fontFamily={sans}
                fontWeight="600"
              >
                {srv.label}
              </text>
              <line
                x1="216"
                y1={65 + idx * 7}
                x2="270"
                y2={srv.y + 14}
                stroke="#265775"
                strokeWidth="1.2"
                strokeDasharray={idx === 2 ? undefined : "3 2"}
              />
            </g>
          ))}
          <line x1="84" y1="67" x2="132" y2="67" stroke="#265775" strokeWidth="1.6" />
          <line x1="132" y1="78" x2="84" y2="78" stroke="#2c7a4b" strokeWidth="1.6" />
          <text x="108" y="62" textAnchor="middle" fill="#265775" fontSize="8.5" fontFamily={sans}>
            1. {en ? "Query" : "Kueri"}
          </text>
          <text x="108" y="90" textAnchor="middle" fill="#2c7a4b" fontSize="8.5" fontFamily={mono}>
            IP + TTL
          </text>
        </svg>
      );

    case "net-routing":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "Longest Prefix Match & Shortest Path"
              : "Diagram Longest Prefix Match dan Rute Terpendek"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          <rect x="18" y="48" width="92" height="44" rx="8" fill="#265775" />
          <text
            x="64"
            y="67"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Packet Dst" : "IP Tujuan"}
          </text>
          <text x="64" y="81" textAnchor="middle" fill="#dbeeff" fontSize="9.5" fontFamily={mono}>
            192.0.2.130
          </text>
          {[
            { y: 20, prefix: "0.0.0.0/0", via: "Port A", win: false },
            { y: 58, prefix: "192.0.2.0/24", via: "Port B", win: false },
            { y: 96, prefix: "192.0.2.128/26", via: "Port C ✓", win: true },
          ].map((r) => (
            <g key={r.y}>
              <line
                x1="110"
                y1="70"
                x2="152"
                y2={r.y + 14}
                stroke={r.win ? "#265775" : "#b8a78c"}
                strokeWidth={r.win ? "2.2" : "1.2"}
              />
              <rect
                x="154"
                y={r.y}
                width="128"
                height="28"
                rx="5"
                fill={r.win ? "#265775" : "#fffdf8"}
                stroke={r.win ? "#265775" : "#b8a78c"}
                strokeWidth="1.3"
              />
              <text
                x="218"
                y={r.y + 17.5}
                textAnchor="middle"
                fill={r.win ? "#fffdf8" : "#332b20"}
                fontSize="10"
                fontFamily={mono}
                fontWeight={r.win ? "700" : "500"}
              >
                {r.prefix}
              </text>
              <line
                x1="282"
                y1={r.y + 14}
                x2="298"
                y2={r.y + 14}
                stroke={r.win ? "#265775" : "#b8a78c"}
                strokeWidth={r.win ? "2" : "1.2"}
              />
              <rect
                x="300"
                y={r.y}
                width="62"
                height="28"
                rx="5"
                fill={r.win ? "#e1eef7" : "#efe6d3"}
                stroke={r.win ? "#265775" : "#cbbca1"}
              />
              <text
                x="331"
                y={r.y + 17.5}
                textAnchor="middle"
                fill={r.win ? "#1a4663" : "#6a5945"}
                fontSize="9.5"
                fontFamily={sans}
                fontWeight="700"
              >
                {r.via}
              </text>
            </g>
          ))}
        </svg>
      );

    case "net-tcp":
      return (
        <svg
          viewBox="0 0 380 148"
          className={className}
          role="img"
          aria-label={
            en
              ? "TCP Sequence and Cumulative ACK Timeline"
              : "Diagram Urutan Byte dan ACK Kumulatif TCP"
          }
        >
          <rect x="6" y="6" width="368" height="136" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          <text
            x="64"
            y="24"
            textAnchor="middle"
            fill="#265775"
            fontSize="10"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Sender" : "Pengirim"}
          </text>
          <text
            x="316"
            y="24"
            textAnchor="middle"
            fill="#265775"
            fontSize="10"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Receiver" : "Penerima"}
          </text>
          <line x1="64" y1="30" x2="64" y2="132" stroke="#9d8c73" strokeWidth="1.5" />
          <line x1="316" y1="30" x2="316" y2="132" stroke="#9d8c73" strokeWidth="1.5" />
          <line x1="68" y1="42" x2="312" y2="54" stroke="#265775" strokeWidth="1.8" />
          <text x="190" y="42" textAnchor="middle" fill="#265775" fontSize="9" fontFamily={mono}>
            Seq 1001..1100 (100 B) →
          </text>
          <line
            x1="312"
            y1="64"
            x2="68"
            y2="74"
            stroke="#2c7a4b"
            strokeWidth="1.6"
            strokeDasharray="4 2"
          />
          <text x="190" y="65" textAnchor="middle" fill="#2c7a4b" fontSize="9" fontFamily={mono}>
            ← ACK 1101
          </text>
          <line x1="68" y1="84" x2="312" y2="96" stroke="#b3532b" strokeWidth="1.8" />
          <text x="190" y="84" textAnchor="middle" fill="#b3532b" fontSize="9" fontFamily={mono}>
            Seq 1201..1300 ({en ? "gap 1101" : "celah 1101"}) →
          </text>
          <line
            x1="312"
            y1="108"
            x2="68"
            y2="118"
            stroke="#b3532b"
            strokeWidth="1.6"
            strokeDasharray="4 2"
          />
          <text x="190" y="109" textAnchor="middle" fill="#b3532b" fontSize="9" fontFamily={mono}>
            ← Dup ACK 1101 ({en ? "buffered" : "disimpan"})
          </text>
        </svg>
      );

    case "net-mqtt":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "MQTT Publish-Subscribe Broker Architecture"
              : "Diagram Arsitektur Publish-Subscribe MQTT"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f7f0e2" stroke="#d5c6ab" />
          <rect x="18" y="48" width="84" height="48" rx="8" fill="#265775" />
          <text
            x="60"
            y="68"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="10"
            fontFamily={sans}
            fontWeight="700"
          >
            Sensor A7
          </text>
          <text x="60" y="82" textAnchor="middle" fill="#dbeeff" fontSize="8.5" fontFamily={mono}>
            PUB · QoS 1
          </text>
          <rect
            x="148"
            y="38"
            width="86"
            height="68"
            rx="10"
            fill="#fffdf8"
            stroke="#265775"
            strokeWidth="2"
          />
          <text
            x="191"
            y="63"
            textAnchor="middle"
            fill="#265775"
            fontSize="10.5"
            fontFamily={sans}
            fontWeight="700"
          >
            MQTT Broker
          </text>
          <text x="191" y="79" textAnchor="middle" fill="#5b4d3c" fontSize="8.5" fontFamily={mono}>
            lab/roof/temp
          </text>
          <text x="191" y="93" textAnchor="middle" fill="#7c6a54" fontSize="8" fontFamily={sans}>
            {en ? "Topic Router" : "Pengatur Topik"}
          </text>
          <rect
            x="278"
            y="22"
            width="84"
            height="38"
            rx="7"
            fill="#fffdf8"
            stroke="#2c7a4b"
            strokeWidth="1.5"
          />
          <text
            x="320"
            y="39"
            textAnchor="middle"
            fill="#2c7a4b"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Dashboard" : "Grafik Live"}
          </text>
          <text x="320" y="52" textAnchor="middle" fill="#6a5945" fontSize="8" fontFamily={mono}>
            SUB lab/+/temp
          </text>
          <rect
            x="278"
            y="84"
            width="84"
            height="38"
            rx="7"
            fill="#fffdf8"
            stroke="#8a5228"
            strokeWidth="1.5"
          />
          <text
            x="320"
            y="101"
            textAnchor="middle"
            fill="#8a5228"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Archive DB" : "Basis Data"}
          </text>
          <text x="320" y="114" textAnchor="middle" fill="#6a5945" fontSize="8" fontFamily={mono}>
            SUB lab/#
          </text>
          <line x1="102" y1="72" x2="146" y2="72" stroke="#265775" strokeWidth="2" />
          <line x1="234" y1="60" x2="276" y2="41" stroke="#2c7a4b" strokeWidth="1.7" />
          <line x1="234" y1="84" x2="276" y2="103" stroke="#8a5228" strokeWidth="1.7" />
        </svg>
      );

    case "sec-cia":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "CIA Triad and Input Validation Boundary"
              : "Diagram Triad CIA dan Batas Validasi Masukan"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f4f1e6" stroke="#c8c0ac" />
          <polygon
            points="96,22 36,118 156,118"
            fill="#e2f0eb"
            stroke="#166056"
            strokeWidth="1.8"
          />
          <text
            x="96"
            y="18"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Confidentiality" : "Kerahasiaan"}
          </text>
          <text
            x="38"
            y="131"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Integrity" : "Integritas"}
          </text>
          <text
            x="154"
            y="131"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Availability" : "Ketersediaan"}
          </text>
          <text
            x="96"
            y="88"
            textAnchor="middle"
            fill="#166056"
            fontSize="12"
            fontFamily={sans}
            fontWeight="700"
          >
            CIA
          </text>
          <rect
            x="196"
            y="24"
            width="164"
            height="96"
            rx="8"
            fill="#fffdf8"
            stroke="#166056"
            strokeWidth="1.4"
          />
          <text
            x="278"
            y="42"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Trust Boundary Filter" : "Filter Batas Kepercayaan"}
          </text>
          <text x="210" y="63" fill="#2c3a35" fontSize="9.5" fontFamily={mono}>
            1. Size limit (DoS)
          </text>
          <text x="210" y="82" fill="#2c3a35" fontSize="9.5" fontFamily={mono}>
            2. Strict type check
          </text>
          <text x="210" y="101" fill="#2c3a35" fontSize="9.5" fontFamily={mono}>
            3. Domain range [-20..60]
          </text>
        </svg>
      );

    case "sec-hash":
      return (
        <svg
          viewBox="0 0 380 140"
          className={className}
          role="img"
          aria-label={en ? "SHA-256 Avalanche Effect" : "Diagram Efek Longsoran SHA-256"}
        >
          <rect x="6" y="6" width="368" height="128" rx="10" fill="#f4f1e6" stroke="#c8c0ac" />
          <rect
            x="18"
            y="24"
            width="100"
            height="34"
            rx="6"
            fill="#fffdf8"
            stroke="#166056"
            strokeWidth="1.4"
          />
          <text x="68" y="45" textAnchor="middle" fill="#1f2d29" fontSize="10.5" fontFamily={mono}>
            {'"A7,28\\n"'}
          </text>
          <rect
            x="18"
            y="82"
            width="100"
            height="34"
            rx="6"
            fill="#fffdf8"
            stroke="#b3492c"
            strokeWidth="1.4"
          />
          <text x="68" y="103" textAnchor="middle" fill="#b3492c" fontSize="10.5" fontFamily={mono}>
            {'"A7,28\\r\\n"'}
          </text>
          <rect x="148" y="50" width="76" height="40" rx="8" fill="#166056" />
          <text
            x="186"
            y="74"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="10.5"
            fontFamily={sans}
            fontWeight="700"
          >
            SHA-256
          </text>
          <line x1="118" y1="41" x2="146" y2="62" stroke="#166056" strokeWidth="1.6" />
          <line x1="118" y1="99" x2="146" y2="78" stroke="#b3492c" strokeWidth="1.6" />
          <rect x="248" y="24" width="114" height="34" rx="6" fill="#e2f0eb" stroke="#166056" />
          <text
            x="305"
            y="45"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={mono}
            fontWeight="700"
          >
            9f2a8c...41e0
          </text>
          <rect x="248" y="82" width="114" height="34" rx="6" fill="#fbeae5" stroke="#b3492c" />
          <text
            x="305"
            y="103"
            textAnchor="middle"
            fill="#b3492c"
            fontSize="9.5"
            fontFamily={mono}
            fontWeight="700"
          >
            3b71d4...a89c
          </text>
          <line x1="224" y1="62" x2="246" y2="41" stroke="#166056" strokeWidth="1.6" />
          <line x1="224" y1="78" x2="246" y2="99" stroke="#b3492c" strokeWidth="1.6" />
          <text x="305" y="74" textAnchor="middle" fill="#6b5c48" fontSize="8.5" fontFamily={sans}>
            {en ? "~50% bits flip (Avalanche)" : "~50% bit berubah total"}
          </text>
        </svg>
      );

    case "sec-hmac":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en ? "HMAC Sign and Constant-Time Verify" : "Diagram Tanda Tangan dan Verifikasi HMAC"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f4f1e6" stroke="#c8c0ac" />
          <rect x="18" y="24" width="96" height="42" rx="6" fill="#166056" />
          <text
            x="66"
            y="42"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Sender" : "Pengirim"}
          </text>
          <text x="66" y="56" textAnchor="middle" fill="#cceae4" fontSize="8.5" fontFamily={mono}>
            HMAC(K, msg)
          </text>
          <rect
            x="142"
            y="28"
            width="94"
            height="34"
            rx="6"
            fill="#fffdf8"
            stroke="#166056"
            strokeWidth="1.4"
          />
          <text x="189" y="49" textAnchor="middle" fill="#1f2d29" fontSize="9.5" fontFamily={mono}>
            msg || tag
          </text>
          <rect x="262" y="24" width="100" height="42" rx="6" fill="#166056" />
          <text
            x="312"
            y="42"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Receiver" : "Penerima"}
          </text>
          <text x="312" y="56" textAnchor="middle" fill="#cceae4" fontSize="8.5" fontFamily={mono}>
            {"HMAC(K, msg')"}
          </text>
          <line x1="114" y1="45" x2="140" y2="45" stroke="#166056" strokeWidth="1.8" />
          <line x1="236" y1="45" x2="260" y2="45" stroke="#166056" strokeWidth="1.8" />
          <rect
            x="74"
            y="88"
            width="232"
            height="34"
            rx="7"
            fill="#e2f0eb"
            stroke="#166056"
            strokeWidth="1.3"
          />
          <text
            x="190"
            y="109"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={mono}
            fontWeight="700"
          >
            {"compare_digest(tag, tag') → "}
            {en ? "Constant-time" : "Waktu konstan"}
          </text>
          <line
            x1="312"
            y1="66"
            x2="312"
            y2="105"
            stroke="#166056"
            strokeWidth="1.3"
            strokeDasharray="3 2"
          />
          <line x1="312" y1="105" x2="306" y2="105" stroke="#166056" strokeWidth="1.3" />
        </svg>
      );

    case "sec-aead":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en ? "AES-GCM Authenticated Encryption" : "Diagram Enkripsi Terautentikasi AES-GCM"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f4f1e6" stroke="#c8c0ac" />
          {[
            { y: 18, text: "Key (256-bit)" },
            { y: 48, text: en ? "Nonce (96-bit unique)" : "Nonce (96-bit unik)" },
            { y: 78, text: en ? "Plaintext" : "Teks Asli" },
            { y: 108, text: "AAD (Header)" },
          ].map((inp) => (
            <g key={inp.y}>
              <rect
                x="16"
                y={inp.y}
                width="112"
                height="22"
                rx="4"
                fill="#fffdf8"
                stroke="#9e9581"
              />
              <text
                x="72"
                y={inp.y + 14.5}
                textAnchor="middle"
                fill="#2c241b"
                fontSize="8.8"
                fontFamily={mono}
              >
                {inp.text}
              </text>
              <line x1="128" y1={inp.y + 11} x2="154" y2="70" stroke="#166056" strokeWidth="1.2" />
            </g>
          ))}
          <rect x="156" y="42" width="84" height="56" rx="8" fill="#166056" />
          <text
            x="198"
            y="67"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="10.5"
            fontFamily={sans}
            fontWeight="700"
          >
            AES-GCM
          </text>
          <text x="198" y="82" textAnchor="middle" fill="#cceae4" fontSize="8.5" fontFamily={mono}>
            AEAD
          </text>
          <line x1="240" y1="58" x2="262" y2="45" stroke="#166056" strokeWidth="1.8" />
          <line x1="240" y1="82" x2="262" y2="97" stroke="#166056" strokeWidth="1.8" />
          <rect x="264" y="28" width="98" height="32" rx="6" fill="#e2f0eb" stroke="#166056" />
          <text
            x="313"
            y="48"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Ciphertext" : "Teks Sandi"}
          </text>
          <rect x="264" y="82" width="98" height="32" rx="6" fill="#e2f0eb" stroke="#166056" />
          <text
            x="313"
            y="102"
            textAnchor="middle"
            fill="#166056"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            Auth Tag (128b)
          </text>
        </svg>
      );

    case "sec-audit":
      return (
        <svg
          viewBox="0 0 380 140"
          className={className}
          role="img"
          aria-label={
            en
              ? "Token Lifecycle and Structured Audit Log"
              : "Diagram Siklus Token dan Jejak Audit Terstruktur"
          }
        >
          <rect x="6" y="6" width="368" height="128" rx="10" fill="#f4f1e6" stroke="#c8c0ac" />
          {[
            { x: 18, step: "1", title: "CSPRNG", sub: "256-bit" },
            { x: 108, step: "2", title: "SHA-256", sub: en ? "Store hash" : "Simpan hash" },
            { x: 198, step: "3", title: en ? "Atomic Pop" : "Tukar 1x", sub: "TTL check" },
            { x: 288, step: "4", title: "Audit Log", sub: en ? "No secrets!" : "Tanpa rahasia!" },
          ].map((s, idx) => (
            <g key={s.step}>
              <rect
                x={s.x}
                y="34"
                width="76"
                height="68"
                rx="8"
                fill={idx === 3 ? "#166056" : "#fffdf8"}
                stroke="#166056"
                strokeWidth="1.4"
              />
              <circle cx={s.x + 38} cy="52" r="10" fill={idx === 3 ? "#fffdf8" : "#e2f0eb"} />
              <text
                x={s.x + 38}
                y="55.5"
                textAnchor="middle"
                fill="#166056"
                fontSize="10"
                fontFamily={sans}
                fontWeight="700"
              >
                {s.step}
              </text>
              <text
                x={s.x + 38}
                y="75"
                textAnchor="middle"
                fill={idx === 3 ? "#fffdf8" : "#1f2d29"}
                fontSize="9.5"
                fontFamily={sans}
                fontWeight="700"
              >
                {s.title}
              </text>
              <text
                x={s.x + 38}
                y="90"
                textAnchor="middle"
                fill={idx === 3 ? "#cceae4" : "#6a5945"}
                fontSize="8.5"
                fontFamily={mono}
              >
                {s.sub}
              </text>
              {idx < 3 && (
                <line
                  x1={s.x + 76}
                  y1="68"
                  x2={s.x + 90}
                  y2="68"
                  stroke="#166056"
                  strokeWidth="1.8"
                />
              )}
            </g>
          ))}
        </svg>
      );

    case "ml-supervised":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={en ? "Bias-Variance Tradeoff U-Curve" : "Kurva Bias-Variance Tradeoff"}
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f8efe5" stroke="#d9c3ad" />
          <line x1="42" y1="22" x2="42" y2="114" stroke="#7d644d" strokeWidth="1.5" />
          <line x1="42" y1="114" x2="352" y2="114" stroke="#7d644d" strokeWidth="1.5" />
          {/* Training error */}
          <path
            d="M54 42 Q150 86 340 105"
            fill="none"
            stroke="#265775"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          {/* Test error U-curve */}
          <path d="M54 34 Q185 118 340 36" fill="none" stroke="#904327" strokeWidth="2.5" />
          {/* Optimal zone */}
          <line
            x1="196"
            y1="24"
            x2="196"
            y2="114"
            stroke="#2c7a4b"
            strokeWidth="1.4"
            strokeDasharray="3 3"
          />
          <circle cx="196" cy="76" r="4.5" fill="#2c7a4b" />
          <text
            x="196"
            y="20"
            textAnchor="middle"
            fill="#2c7a4b"
            fontSize="9"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Sweet spot" : "Titik optimal"}
          </text>
          <text x="90" y="106" textAnchor="middle" fill="#7c634d" fontSize="8.5" fontFamily={sans}>
            Underfitting
          </text>
          <text x="304" y="106" textAnchor="middle" fill="#7c634d" fontSize="8.5" fontFamily={sans}>
            Overfitting
          </text>
          <text
            x="342"
            y="31"
            textAnchor="end"
            fill="#904327"
            fontSize="8.8"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Test Error" : "Galat Uji"}
          </text>
          <text
            x="342"
            y="99"
            textAnchor="end"
            fill="#265775"
            fontSize="8.8"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Train Error" : "Galat Latih"}
          </text>
          <text x="196" y="130" textAnchor="middle" fill="#5e4936" fontSize="9" fontFamily={sans}>
            {en ? "Model Flexibility →" : "Kompleksitas Model →"}
          </text>
        </svg>
      );

    case "ml-ols":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "Ordinary Least Squares Regression Line and Residuals"
              : "Diagram Garis Regresi OLS dan Residual"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f8efe5" stroke="#d9c3ad" />
          <line x1="42" y1="18" x2="42" y2="114" stroke="#7d644d" strokeWidth="1.5" />
          <line x1="42" y1="114" x2="354" y2="114" stroke="#7d644d" strokeWidth="1.5" />
          <line x1="60" y1="98" x2="340" y2="28" stroke="#904327" strokeWidth="2.4" />
          {[
            { x: 92, y: 76, ly: 90 },
            { x: 148, y: 88, ly: 76 },
            { x: 204, y: 48, ly: 62 },
            { x: 260, y: 60, ly: 48 },
            { x: 314, y: 24, ly: 34.5 },
          ].map((pt) => (
            <g key={pt.x}>
              <line
                x1={pt.x}
                y1={pt.y}
                x2={pt.x}
                y2={pt.ly}
                stroke="#c85f37"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <circle cx={pt.x} cy={pt.y} r="4.5" fill="#265775" />
            </g>
          ))}
          <text x="275" y="102" fill="#904327" fontSize="10" fontFamily={mono} fontWeight="700">
            ŷ = wx + b
          </text>
          <text x="206" y="130" textAnchor="middle" fill="#5e4936" fontSize="9" fontFamily={sans}>
            {en
              ? "Minimising ∑ (yᵢ − ŷᵢ)² (squared residuals)"
              : "Meminimalkan ∑ (yᵢ − ŷᵢ)² (kuadrat residual)"}
          </text>
        </svg>
      );

    case "ml-split":
      return (
        <svg
          viewBox="0 0 380 140"
          className={className}
          role="img"
          aria-label={
            en
              ? "Chronological Train, Validation, and Test Split"
              : "Diagram Pemisahan Kronologis Latih, Validasi, dan Uji"
          }
        >
          <rect x="6" y="6" width="368" height="128" rx="10" fill="#f8efe5" stroke="#d9c3ad" />
          <text x="20" y="26" fill="#904327" fontSize="9.5" fontFamily={sans} fontWeight="700">
            {en
              ? "Chronological Split (Prevents Data Leakage)"
              : "Pemisahan Urut Waktu (Mencegah Kebocoran Data)"}
          </text>
          <rect x="18" y="38" width="188" height="34" rx="6" fill="#265775" />
          <text
            x="112"
            y="59"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="10"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Train (Days 1–14)" : "Latih (Hari 1–14)"}
          </text>
          <rect x="210" y="38" width="76" height="34" rx="6" fill="#c77d2c" />
          <text
            x="248"
            y="59"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Val 15–21" : "Val 15–21"}
          </text>
          <rect x="290" y="38" width="72" height="34" rx="6" fill="#904327" />
          <text
            x="326"
            y="59"
            textAnchor="middle"
            fill="#fffdf8"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Test 22–28" : "Uji 22–28"}
          </text>
          <rect x="18" y="84" width="344" height="34" rx="6" fill="#fffdf8" stroke="#cbb8a4" />
          <text
            x="190"
            y="99"
            textAnchor="middle"
            fill="#3a2f22"
            fontSize="9"
            fontFamily={sans}
            fontWeight="600"
          >
            {en
              ? "Scaler / Imputer fitted ONLY on Train fold"
              : "Normalisasi / Rata-rata dihitung HANYA dari data Latih"}
          </text>
          <text x="190" y="112" textAnchor="middle" fill="#7c634d" fontSize="8.5" fontFamily={mono}>
            Past → Present → Future (TimeSeriesSplit)
          </text>
        </svg>
      );

    case "ml-confusion":
      return (
        <svg
          viewBox="0 0 380 146"
          className={className}
          role="img"
          aria-label={en ? "Confusion Matrix Diagram" : "Diagram Confusion Matrix"}
        >
          <rect x="6" y="6" width="368" height="134" rx="10" fill="#f8efe5" stroke="#d9c3ad" />
          <text
            x="166"
            y="23"
            textAnchor="middle"
            fill="#5e4936"
            fontSize="9"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Actual Positive" : "Aktual Positif"}
          </text>
          <text
            x="292"
            y="23"
            textAnchor="middle"
            fill="#5e4936"
            fontSize="9"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Actual Negative" : "Aktual Negatif"}
          </text>
          <text
            x="58"
            y="56"
            textAnchor="middle"
            fill="#5e4936"
            fontSize="9"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Pred +" : "Prediksi +"}
          </text>
          <text
            x="58"
            y="106"
            textAnchor="middle"
            fill="#5e4936"
            fontSize="9"
            fontFamily={sans}
            fontWeight="700"
          >
            {en ? "Pred −" : "Prediksi −"}
          </text>
          <rect
            x="108"
            y="30"
            width="116"
            height="44"
            rx="6"
            fill="#e1f0e6"
            stroke="#2c7a4b"
            strokeWidth="1.5"
          />
          <text
            x="166"
            y="50"
            textAnchor="middle"
            fill="#1e5e38"
            fontSize="11"
            fontFamily={mono}
            fontWeight="700"
          >
            TP = 8
          </text>
          <text x="166" y="65" textAnchor="middle" fill="#2c7a4b" fontSize="8.5" fontFamily={sans}>
            {en ? "Correct alert" : "Deteksi tepat"}
          </text>
          <rect
            x="234"
            y="30"
            width="116"
            height="44"
            rx="6"
            fill="#fbe9e4"
            stroke="#b3492c"
            strokeWidth="1.4"
          />
          <text
            x="292"
            y="50"
            textAnchor="middle"
            fill="#904327"
            fontSize="11"
            fontFamily={mono}
            fontWeight="700"
          >
            FP = 4
          </text>
          <text x="292" y="65" textAnchor="middle" fill="#904327" fontSize="8.5" fontFamily={sans}>
            {en ? "False alarm" : "Alarm palsu"}
          </text>
          <rect
            x="108"
            y="82"
            width="116"
            height="44"
            rx="6"
            fill="#fdf2dd"
            stroke="#b87d1e"
            strokeWidth="1.4"
          />
          <text
            x="166"
            y="102"
            textAnchor="middle"
            fill="#8f5c11"
            fontSize="11"
            fontFamily={mono}
            fontWeight="700"
          >
            FN = 2
          </text>
          <text x="166" y="117" textAnchor="middle" fill="#8f5c11" fontSize="8.5" fontFamily={sans}>
            {en ? "Missed event" : "Terlewat"}
          </text>
          <rect
            x="234"
            y="82"
            width="116"
            height="44"
            rx="6"
            fill="#eaf1f6"
            stroke="#265775"
            strokeWidth="1.4"
          />
          <text
            x="292"
            y="102"
            textAnchor="middle"
            fill="#265775"
            fontSize="11"
            fontFamily={mono}
            fontWeight="700"
          >
            TN = 86
          </text>
          <text x="292" y="117" textAnchor="middle" fill="#265775" fontSize="8.5" fontFamily={sans}>
            {en ? "Normal quiet" : "Aman normal"}
          </text>
        </svg>
      );

    case "ml-regularization":
      return (
        <svg
          viewBox="0 0 380 144"
          className={className}
          role="img"
          aria-label={
            en
              ? "L1 Lasso vs L2 Ridge Regularization Geometry"
              : "Diagram Geometri Regularisasi Lasso L1 dan Ridge L2"
          }
        >
          <rect x="6" y="6" width="368" height="132" rx="10" fill="#f8efe5" stroke="#d9c3ad" />
          {/* Left: L1 Diamond */}
          <line x1="40" y1="74" x2="160" y2="74" stroke="#b9a48f" strokeWidth="1.2" />
          <line x1="100" y1="24" x2="100" y2="122" stroke="#b9a48f" strokeWidth="1.2" />
          <polygon
            points="100,40 134,74 100,108 66,74"
            fill="#e1eef7"
            stroke="#265775"
            strokeWidth="1.8"
          />
          <circle cx="100" cy="40" r="4" fill="#904327" />
          <text
            x="100"
            y="130"
            textAnchor="middle"
            fill="#265775"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            Lasso (L1): |w₁|+|w₂| ≤ t
          </text>
          {/* Right: L2 Circle */}
          <line x1="220" y1="74" x2="340" y2="74" stroke="#b9a48f" strokeWidth="1.2" />
          <line x1="280" y1="24" x2="280" y2="122" stroke="#b9a48f" strokeWidth="1.2" />
          <circle cx="280" cy="74" r="34" fill="#f9e6dc" stroke="#904327" strokeWidth="1.8" />
          <circle cx="298" cy="45" r="4" fill="#265775" />
          <text
            x="280"
            y="130"
            textAnchor="middle"
            fill="#904327"
            fontSize="9.5"
            fontFamily={sans}
            fontWeight="700"
          >
            Ridge (L2): w₁²+w₂² ≤ t
          </text>
        </svg>
      );
  }
}
