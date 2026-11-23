import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedLocalBimbingan } from './seed-bimbingan';

const prisma = new PrismaClient();

async function seedEducation() {
  const count = await prisma.education.count();
  if (count > 0) {
    console.log(`Education already has ${count} row(s). Skipping.`);
    return;
  }

  await prisma.education.createMany({
    data: [
      {
        institution: 'Institut Teknologi Bandung (ITB)',
        degree: "Master's Degree (M.T.)",
        field: 'Computer Science',
        location: 'Bandung, Indonesia',
        order: 0,
        published: true,
      },
      {
        institution: 'Universitas Diponegoro (UNDIP)',
        degree: "Bachelor's Degree (S.Kom.)",
        field: 'Computer Science',
        location: 'Semarang, Indonesia',
        order: 1,
        published: true,
      },
    ],
  });
  console.log('Seeded Education: ITB, UNDIP.');
}

async function seedSkills() {
  const count = await prisma.skill.count();
  if (count > 0) {
    console.log(`Skills already has ${count} row(s). Skipping.`);
    return;
  }

  await prisma.skill.createMany({
    data: [
      {
        name: 'Cybersecurity & Network Security',
        description:
          'Research and teaching focused on cybersecurity and network security.',
        details: [
          'Cybersecurity Fundamentals',
          'Network Security',
          'Security Analysis',
          'Secure System Design',
          'Cyber-Physical System Security',
        ].join('\n'),
        rating: 5,
        icon: 'shield',
        order: 0,
        published: true,
      },
      {
        name: 'Cryptography & Blockchain',
        description:
          'Research and teaching in cryptographic techniques, secure information systems, and blockchain.',
        details: [
          'Symmetric-key Cryptography',
          'Public-key Cryptography',
          'Hash Functions & Digital Signatures',
          'Blockchain Fundamentals',
          'Secure Distributed Systems',
        ].join('\n'),
        rating: 5,
        icon: 'shield',
        order: 1,
        published: true,
      },
      {
        name: 'Steganography & Digital Watermarking',
        description:
          'Research on information hiding and digital media protection.',
        details: [
          'Coverless Steganography',
          'Image Steganography',
          'Audio Steganography',
          'Video Steganography',
          'Digital Watermarking',
          'Information Hiding & Detection',
        ].join('\n'),
        rating: 5,
        icon: 'paper',
        order: 2,
        published: true,
      },
      {
        name: 'Internet of Things (IoT)',
        description:
          'Research and system development involving connected devices and pervasive computing.',
        details: [
          'IoT Architecture',
          'Sensor & Device Integration',
          'Device Communication',
          'Data Acquisition & Monitoring',
          'Pervasive Computing',
        ].join('\n'),
        rating: 5,
        icon: 'cpu',
        order: 3,
        published: true,
      },
      {
        name: 'Embedded Systems',
        description: 'Teaching and prototyping embedded computing systems.',
        details: [
          'Microcontrollers',
          'Embedded Programming',
          'Sensor Interfaces',
          'Hardware–Software Integration',
          'Prototype Development',
        ].join('\n'),
        rating: 5,
        icon: 'cpu',
        order: 4,
        published: true,
      },
      {
        name: 'System Design',
        description:
          'Designing integrated computing systems and technology solutions.',
        details: [
          'Requirements Analysis',
          'System Architecture',
          'API & Data Flow Design',
          'Database Design',
          'System Integration',
        ].join('\n'),
        rating: 5,
        icon: 'laptop',
        order: 5,
        published: true,
      },
      {
        name: 'Web & Software Development',
        description:
          'Teaching and developing web-based and general software applications.',
        details: [
          'JavaScript, TypeScript & Dart',
          'React, Next.js & Vite',
          'Node.js, NestJS & REST APIs',
          'Flutter Mobile Development',
          'Bootstrap & Tailwind CSS',
          'Responsive Web Development',
        ].join('\n'),
        rating: 5,
        icon: 'javascript',
        order: 6,
        published: true,
      },
      {
        name: 'Algorithms & Programming',
        description:
          'Teaching foundational algorithmic thinking and programming.',
        details: [
          'Algorithm Design',
          'Data Structures',
          'Complexity Analysis',
          'Computational Problem Solving',
          'Programming Fundamentals',
        ].join('\n'),
        rating: 5,
        icon: 'post',
        order: 7,
        published: true,
      },
      {
        name: 'Artificial Intelligence',
        description:
          'Research focus spanning artificial intelligence and computing applications.',
        details: [
          'Machine Learning Fundamentals',
          'Data Preparation',
          'Model Evaluation',
          'Intelligent System Applications',
          'Applied AI Research',
        ].join('\n'),
        rating: 4,
        icon: 'star',
        order: 8,
        published: true,
      },
    ],
  });
  console.log('Seeded 9 Skills.');
}

async function seedCourses() {
  const count = await prisma.course.count();
  if (count > 0) {
    console.log(`Courses already has ${count} row(s). Skipping.`);
    return;
  }

  await prisma.course.createMany({
    data: [
      {
        name: 'Algoritma dan Pemrograman',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Builds foundations in algorithmic problem solving, control flow, data structures, and structured programming.',
        image: '/images/courses/algorithms-programming.webp',
        classification: 'Wajib',
        order: 0,
      },
      {
        name: 'Jaringan Komputer',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers network architecture, protocols, addressing, routing, services, and practical troubleshooting.',
        image: '/images/courses/computer-networks.webp',
        classification: 'Wajib',
        order: 1,
      },
      {
        name: 'Keamanan dalam Perangkat Lunak',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers secure software development, threat modeling, secure coding, vulnerability testing, and dependency security.',
        image: '/images/courses/software-security.webp',
        classification: 'Wajib',
        order: 2,
      },
      {
        name: 'Keamanan Siber',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers cybersecurity principles, threat analysis, system defense, incident response, and digital asset protection.',
        image: '/images/courses/cybersecurity.webp',
        classification: 'Wajib',
        order: 3,
      },
      {
        name: 'Kriptografi',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Explores classical and modern cryptography, symmetric and public-key systems, hashing, and digital signatures.',
        image: '/images/courses/cryptography.webp',
        classification: 'Wajib',
        order: 4,
      },
      {
        name: 'Sistem Operasi',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers process management, memory, file systems, concurrency, and core operating-system architecture.',
        image: '/images/courses/operating-systems.webp',
        classification: 'Wajib',
        order: 5,
      },
      {
        name: 'Pengantar Komputer dan Software 1',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Introduces computer hardware, software, operating environments, files, applications, and digital literacy.',
        image: '/images/courses/computer-software-1.webp',
        classification: 'Wajib',
        order: 6,
      },
      {
        name: 'Pengantar Komputer dan Software 2',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Develops practical understanding of software workflows, data management, operating tools, and digital productivity.',
        image: '/images/courses/computer-software-2.webp',
        classification: 'Wajib',
        order: 7,
      },
      {
        name: 'Dasar Teknologi Digital',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Introduces digital logic, data representation, electronic building blocks, and foundational digital systems.',
        image: '/images/courses/digital-technology.webp',
        classification: 'Wajib',
        order: 8,
      },
      {
        name: 'Pengenalan Komputasi',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Introduces computer systems, data representation, software concepts, and computational thinking.',
        image: '/images/courses/computing-fundamentals.webp',
        classification: 'Wajib',
        order: 9,
      },
      {
        name: 'Pengenalan Prodi Teknik Informatika',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Introduces the informatics curriculum, academic practices, professional ethics, research areas, and career paths.',
        image: '/images/courses/informatics-orientation.webp',
        classification: 'Wajib',
        order: 10,
      },
      {
        name: 'Kapita Selekta Informatika',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Examines selected and emerging topics in informatics through current research, discussion, and applied study.',
        image: '/images/courses/selected-topics.webp',
        classification: 'Pilihan',
        order: 11,
      },
      {
        name: 'Sistem Tertanam',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers microcontrollers, sensors, embedded programming, and hardware-software integration for smart devices.',
        image: '/images/courses/embedded-systems.webp',
        classification: 'Pilihan',
        order: 12,
      },
      {
        name: 'Keamanan Jaringan',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Studies network threats, secure protocols, firewalls, access control, monitoring, and incident mitigation.',
        image: '/images/courses/network-security.webp',
        classification: 'Pilihan',
        order: 13,
      },
      {
        name: 'Pemrograman Web',
        institution: 'Institut Teknologi Sumatera',
        description:
          'Covers web application development, responsive interfaces, client and server programming, APIs, and data management.',
        image: '/images/courses/web-programming.webp',
        classification: 'Pilihan',
        order: 14,
      },
    ],
  });
  console.log('Seeded 15 unique teaching-history courses.');
}

async function seedExperience() {
  const count = await prisma.experience.count();
  if (count > 0) {
    console.log(`Experience already has ${count} row(s). Skipping.`);
    return;
  }

  await prisma.experience.create({
    data: {
      position: 'Lecturer, Informatics Engineering',
      company: 'Institut Teknologi Sumatera (ITERA)',
      location: 'Bandar Lampung, Indonesia',
      startDate: new Date('2019-01-01'),
      endDate: null,
      description: [
        'Teaches courses spanning systems programming, web development, cryptography, and network security.',
        'Leads research in cybersecurity and pervasive computing, with grant-funded prototypes in IoT and system security.',
        'Supervises student projects, including Cemtrack (emission tracking) and ARTour (AR tourism).',
      ].join('\n'),
      achievements: [
        'Teaches courses spanning systems programming, web development, cryptography, and network security.',
        'Leads the Cyber Security and Pervasive Computing research lab, with grant-funded research and prototypes in IoT and cybersecurity.',
        'Supervised and built Cemtrack, a Flutter app for real-time vehicle emission monitoring (CO2, CH4, N2O).',
        'Supervised and built ARTour, an augmented reality tourism app for Lampung destinations.',
      ].join('\n'),
      skills: [
        'Cybersecurity',
        'Cryptography',
        'IoT',
        'Network Security',
        'Web Development',
        'Mobile Development',
      ].join('\n'),
      companyUrl: 'https://itera.ac.id',
      order: 0,
      published: true,
    },
  });
  console.log('Seeded Experience: ITERA lecturer.');
}

async function main() {
  await seedEducation();
  await seedSkills();
  await seedCourses();
  await seedExperience();
  await seedLocalBimbingan(prisma);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
