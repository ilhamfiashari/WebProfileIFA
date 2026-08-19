import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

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
        name: 'Cybersecurity & Cryptography',
        description:
          'Research and teaching in steganography, watermarking, and cryptography for secure systems.',
        rating: 5,
        icon: 'shield',
        order: 0,
        published: true,
      },
      {
        name: 'IoT & System Design',
        description:
          'Builds IoT and embedded system prototypes, including smart aquaculture monitoring research at ITERA.',
        rating: 5,
        icon: 'cpu',
        order: 1,
        published: true,
      },
      {
        name: 'Next.js',
        description:
          'Effortlessly builds dynamic apps with routing, layouts, loading UI, and API routes.',
        rating: 5,
        icon: 'nextjs',
        order: 2,
        published: true,
      },
      {
        name: 'NestJS',
        description:
          'Creates scalable and modular backend applications with a progressive Node.js framework.',
        rating: 4,
        icon: 'nestjs',
        order: 3,
        published: true,
      },
      {
        name: 'TypeScript',
        description:
          'Enhances JavaScript with static types, making code more understandable and reliable.',
        rating: 5,
        icon: 'typescript',
        order: 4,
        published: true,
      },
      {
        name: 'JavaScript',
        description:
          'Creates interactive and dynamic web experiences with the versatile scripting language.',
        rating: 5,
        icon: 'javascript',
        order: 5,
        published: true,
      },
      {
        name: 'Flutter',
        description:
          'Builds cross-platform mobile apps, including Cemtrack, a carbon emission tracking app.',
        rating: 5,
        icon: 'flutter',
        order: 6,
        published: true,
      },
      {
        name: 'Dart',
        description: 'Powers Flutter mobile app development with a fast, object-oriented language.',
        rating: 5,
        icon: 'dart',
        order: 7,
        published: true,
      },
      {
        name: 'Vite',
        description:
          'Builds location-based AR web experiences, including ARTour, an AR tourism guide for Lampung.',
        rating: 4,
        icon: 'vite',
        order: 8,
        published: true,
      },
      {
        name: 'Bootstrap',
        description: 'Quickly creates responsive and appealing web designs using a popular CSS framework.',
        rating: 4,
        icon: 'bootstrap',
        order: 9,
        published: true,
      },
    ],
  });
  console.log('Seeded 10 Skills.');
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
  await seedExperience();
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
