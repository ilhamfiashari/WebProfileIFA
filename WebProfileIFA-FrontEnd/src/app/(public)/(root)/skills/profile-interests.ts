import { getSkills, type SkillEntry } from "@/utils/api";

type RecordFields = Pick<SkillEntry, "id" | "name" | "description" | "details"> & { rating?: number };
export type Artwork = "terrain" | "network" | "knot" | "signals" | "layers" | "neurons" | "algorithm" | "architecture" | "embedded";
export type Domain = "security" | "iot" | "software" | "intelligence";
export type Interest = RecordFields & { art: Artwork; domain: Domain; aliases?: string };

function classify(name: string): Pick<Interest, "art" | "domain"> {
  const software = /software (engineering|development)|(?:rekayasa|pengembangan|teknik) (?:web (?:dan|&) )?(?:perangkat lunak|piranti lunak|software)|pengembangan web|web (?:and|&) (?:mobile|software)|web development|\brpl\b/i;
  if (software.test(name) || /sistem cerdas|intelligent systems?|artificial intelligence|kecerdasan (buatan|artifisial)|\b(ai|ml)\b|machine learning|deep learning|pembelajaran (mesin|mendalam)|neural network|jaringan saraf/i.test(name))
    return { domain: "intelligence", art: "neurons" };
  if (/steg[ao]|information hiding/i.test(name)) return { domain: "security", art: "terrain" };
  if (/crypto|blockchain|kripto/i.test(name)) return { domain: "security", art: "knot" };
  if (/cyber|security|keamanan|siber|network|jaringan/i.test(name)) return { domain: "security", art: "network" };
  if (/embedded|tertanam|mikrokontroler/i.test(name)) return { domain: "iot", art: "embedded" };
  if (/\biot\b|internet of things|sensor|pervasive/i.test(name)) return { domain: "iot", art: "signals" };
  if (/algorit|komputasi/i.test(name)) return { domain: "software", art: "algorithm" };
  if (/system design|desain sistem|perancangan sistem/i.test(name)) return { domain: "software", art: "architecture" };
  return { domain: "software", art: "layers" };
}

// Group before limiting the home preview so related entries share a single card.
// Only public presentation changes. The original CMS records remain editable.
export async function getResearchInterests(en: boolean): Promise<Interest[]> {
  const skills = await getSkills();
  const records: RecordFields[] = skills?.slice().sort((a, b) => b.rating - a.rating) ?? profileInterests(en);
  const items = records.map(record => ({ ...record, ...classify(record.name) }));
  const grouped = items.filter(item => item.domain === "intelligence");
  const interests: Interest[] = items.filter(item => item.domain !== "intelligence");
  if (grouped.length) {
    const topics = grouped.flatMap(item => {
      const name = item.name.trim();
      const isHeading = /^(ai|(?:pengembangan )?sistem cerdas|intelligent systems?(?: development)?|artificial intelligence|kecerdasan buatan)$/i.test(name);
      return [isHeading ? "" : name, ...(item.details ?? "").split("\n")];
    });
    const aliases = [
      "AI ML artificial intelligence kecerdasan buatan machine learning pembelajaran mesin",
      "software engineering software development rekayasa perangkat lunak pengembangan sistem cerdas",
      ...grouped.flatMap(item => [item.name, item.description]),
    ];
    interests.push({
      ...grouped[0],
      name: en ? "Intelligent Systems Development" : "Pengembangan Sistem Cerdas",
      description: en
        ? "I combine software engineering and machine learning to build applications that use data to support decisions."
        : "Saya memadukan rekayasa perangkat lunak dan pembelajaran mesin untuk membuat aplikasi pendukung keputusan.",
      details: [...new Set(topics.map(topic => topic.trim()).filter(Boolean))].join("\n"),
      aliases: aliases.join(" "),
      // Separate proficiency scores do not represent one combined field.
      rating: grouped.length === 1 ? grouped[0].rating : undefined,
    });
  }
  // Reserve the first five positions for one representative of each field.
  // Missing fields leave no gaps. Other entries keep their CMS rating order.
  const order: Artwork[] = ["terrain", "knot", "signals", "network", "neurons"];
  const featured = order.flatMap(art => {
    const index = interests.findIndex(item => item.art === art);
    return index === -1 ? [] : interests.splice(index, 1);
  });
  return [...featured, ...interests];
}

// Short overview from the public profile when the content service is unavailable.
// A successful response, including an empty list, always takes precedence.
function profileInterests(en: boolean) {
  const topics = en ? [
    ["Steganography", "In coverless steganography, the message determines how the image, audio or video is generated.", "Image generation\nAudio and video steganography\nDetection of hidden information"],
    ["Network Security", "I study how data moves across networks and where that exchange can be compromised.", "Network analysis\nSecure system design\nCyber-physical systems"],
    ["Cryptography and Blockchain", "Encryption protects the contents of a message. Digital signatures help the recipient verify who sent it.", "Symmetric and public-key encryption\nHash functions\nDigital signatures\nDistributed systems"],
    ["Internet of Things", "I work on the path from a sensor reading to a monitoring application, including the devices that collect and relay the data.", "Microcontrollers\nSensor integration\nDevice communication\nData acquisition"],
    ["Software Engineering", "I teach how to translate application requirements into data models, APIs and interfaces for web and mobile devices.", "System architecture\nDatabase design\nWeb and mobile development"],
    ["Intelligent Systems", "How can a model recognize patterns in new data? I study the steps from preparing data to evaluating predictions.", "Data preparation\nMachine learning\nModel evaluation"],
  ] : [
    ["Steganografi", "Dalam steganografi tanpa media pembawa, isi pesan menentukan bagaimana gambar, suara, atau video dibentuk.", "Pembangkitan citra\nSteganografi audio dan video\nDeteksi informasi tersembunyi"],
    ["Keamanan Jaringan", "Saya mengkaji aliran data di jaringan dan mencari titik yang rentan dalam pertukaran informasi.", "Analisis jaringan\nPerancangan sistem yang aman\nSistem siber-fisik"],
    ["Kriptografi dan Blockchain", "Enkripsi menjaga kerahasiaan isi pesan. Tanda tangan digital membantu penerima memeriksa siapa pengirimnya.", "Enkripsi simetris dan kunci publik\nFungsi hash\nTanda tangan digital\nSistem terdistribusi"],
    ["Internet of Things", "Saya meneliti bagaimana perangkat membaca data sensor dan mengirimkannya ke aplikasi pemantauan.", "Mikrokontroler\nIntegrasi sensor\nKomunikasi antarperangkat\nAkuisisi data"],
    ["Rekayasa Perangkat Lunak", "Saya mengajar cara menerjemahkan kebutuhan aplikasi menjadi model data, API, dan antarmuka web maupun seluler.", "Arsitektur sistem\nPerancangan basis data\nPengembangan web dan seluler"],
    ["Sistem Cerdas", "Bagaimana model mengenali pola pada data baru? Saya mempelajari prosesnya dari penyiapan data hingga evaluasi prediksi.", "Penyiapan data\nPembelajaran mesin\nEvaluasi model"],
  ];
  return topics.map(([name, description, details]) => ({ id: name, name, description, details }));
}
