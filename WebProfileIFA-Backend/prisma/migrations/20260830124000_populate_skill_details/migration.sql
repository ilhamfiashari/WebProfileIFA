UPDATE "Skill"
SET
  "name" = 'Cybersecurity & Network Security',
  "description" = 'Research and teaching focused on cybersecurity and network security.',
  "details" = 'Cybersecurity Fundamentals
Network Security
Security Analysis
Secure System Design
Cyber-Physical System Security',
  "rating" = 5,
  "icon" = 'shield',
  "order" = 0
WHERE "name" IN ('Cybersecurity & Cryptography', 'Cybersecurity & Network Security');

UPDATE "Skill"
SET
  "name" = 'Cryptography & Blockchain',
  "description" = 'Research and teaching in cryptographic techniques, secure information systems, and blockchain.',
  "details" = 'Symmetric-key Cryptography
Public-key Cryptography
Hash Functions & Digital Signatures
Blockchain Fundamentals
Secure Distributed Systems',
  "rating" = 5,
  "icon" = 'shield',
  "order" = 1
WHERE "name" IN ('IoT & System Design', 'Cryptography', 'Cryptography & Blockchain');

UPDATE "Skill"
SET
  "name" = 'Steganography & Digital Watermarking',
  "description" = 'Research on information hiding and digital media protection.',
  "details" = 'Coverless Steganography
Image Steganography
Audio Steganography
Video Steganography
Digital Watermarking
Information Hiding & Detection',
  "rating" = 5,
  "icon" = 'paper',
  "order" = 2
WHERE "name" IN ('Next.js', 'Steganography & Digital Watermarking');

UPDATE "Skill"
SET
  "name" = 'Internet of Things (IoT)',
  "description" = 'Research and system development involving connected devices and pervasive computing.',
  "details" = 'IoT Architecture
Sensor & Device Integration
Device Communication
Data Acquisition & Monitoring
Pervasive Computing',
  "rating" = 5,
  "icon" = 'cpu',
  "order" = 3
WHERE "name" IN ('NestJS', 'Internet of Things (IoT)');

UPDATE "Skill"
SET
  "name" = 'Embedded Systems',
  "description" = 'Teaching and prototyping embedded computing systems.',
  "details" = 'Microcontrollers
Embedded Programming
Sensor Interfaces
Hardware–Software Integration
Prototype Development',
  "rating" = 5,
  "icon" = 'cpu',
  "order" = 4
WHERE "name" IN ('TypeScript', 'Embedded Systems');

UPDATE "Skill"
SET
  "name" = 'System Design',
  "description" = 'Designing integrated computing systems and technology solutions.',
  "details" = 'Requirements Analysis
System Architecture
API & Data Flow Design
Database Design
System Integration',
  "rating" = 5,
  "icon" = 'laptop',
  "order" = 5
WHERE "name" IN ('JavaScript', 'System Design');

UPDATE "Skill"
SET
  "name" = 'Web & Software Development',
  "description" = 'Teaching and developing web-based and general software applications.',
  "details" = 'JavaScript, TypeScript & Dart
React, Next.js & Vite
Node.js, NestJS & REST APIs
Flutter Mobile Development
Bootstrap & Tailwind CSS
Responsive Web Development',
  "rating" = 5,
  "icon" = 'javascript',
  "order" = 6
WHERE "name" IN ('Flutter', 'Web & Software Development');

UPDATE "Skill"
SET
  "name" = 'Algorithms & Programming',
  "description" = 'Teaching foundational algorithmic thinking and programming.',
  "details" = 'Algorithm Design
Data Structures
Complexity Analysis
Computational Problem Solving
Programming Fundamentals',
  "rating" = 5,
  "icon" = 'post',
  "order" = 7
WHERE "name" IN ('Dart', 'Algorithms & Programming');

UPDATE "Skill"
SET
  "name" = 'Artificial Intelligence',
  "description" = 'Research focus spanning artificial intelligence and computing applications.',
  "details" = 'Machine Learning Fundamentals
Data Preparation
Model Evaluation
Intelligent System Applications
Applied AI Research',
  "rating" = 4,
  "icon" = 'star',
  "order" = 8
WHERE "name" IN ('Vite', 'Artificial Intelligence');

DELETE FROM "Skill" WHERE "name" IN ('Bootstrap', 'Blockchain');
