import { About, Blog, Contact, Gallery, Home, Newsletter, Person, Social, Work } from "@/types";
import { Line, Row, SmartLink, Text } from "@once-ui-system/core";

const person: Person = {
  firstName: "Ilham",
  lastName: "Firman Ashari",
  name: `Ilham Firman Ashari`,
  role: "Informatics Lecturer",
  avatar: "/images/avatar.svg",
  email: "firman.ashari@if.itera.ac.id",
  location: "Asia/Jakarta", // Expecting the IANA time zone identifier, e.g., 'Europe/Vienna'
  languages: ["English", "Bahasa"], // optional: Leave the array empty if you don't want to display languages
  locale: "en", // BCP 47 language tag for the HTML lang attribute, e.g., 'en', 'ja', 'zh-TW'
};

const newsletter: Newsletter = {
  display: true,
  title: <>Subscribe to {person.firstName}'s Newsletter</>,
  description: <>My weekly newsletter about creativity and engineering</>,
};

const social: Social = [
  // Links are automatically displayed.
  // Import new icons in /once-ui/icons.ts
  // Set essentials: true for links you want to show on the about page
  {
    name: "GitHub",
    icon: "github",
    link: "https://github.com/ilhamfiashari",
    essential: true,
  },
  {
    name: "LinkedIn",
    icon: "linkedin",
    link: "https://www.linkedin.com/in/ilham-firman-ashari-7057761ab/",
    essential: true,
  },
  {
    name: "Email",
    icon: "email",
    link: `mailto:${person.email}`,
    essential: true,
  },
];

const home: Home = {
  path: "/",
  image: "/images/og/home.jpg",
  label: "Home",
  title: `${person.name}'s Portfolio`,
  description: `Portfolio website showcasing my work as a ${person.role}`,
  headline: <>Building bridges between design and code</>,
  featured: {
    display: true,
    title: (
      <Row gap="12" vertical="center">
        <strong className="ml-4">Cemtrack</strong>{" "}
        <Line background="brand-alpha-strong" vert height="20" />
        <Text marginRight="4" onBackground="brand-medium">
          Featured work
        </Text>
      </Row>
    ),
    href: "/work/cemtrack",
  },
  subline: (
    <>
      I'm {person.firstName}, an {person.role.toLowerCase()} at{" "}
      <Text as="span" size="xl" weight="strong">Institut Teknologi Sumatera (ITERA)</Text>. My main projects are <br /> Cemtrack and ARTour.
    </>
  ),
};

const about: About = {
  path: "/about",
  label: "About",
  title: `About – ${person.name}`,
  description: `Meet ${person.name}, ${person.role} at Institut Teknologi Sumatera (ITERA)`,
  tableOfContent: {
    display: true,
    subItems: false,
  },
  avatar: {
    display: true,
  },
  calendar: {
    display: false, // no real booking link yet
    link: "https://cal.com",
  },
  intro: {
    display: true,
    title: "Introduction",
    description: (
      <>
        {person.firstName} is an {person.role.toLowerCase()} at Institut Teknologi Sumatera
        (ITERA), based in Bandar Lampung, Indonesia, specializing in cybersecurity and pervasive
        computing. His main projects are Cemtrack and ARTour, alongside teaching and research in
        cryptography, IoT, and system security.
      </>
    ),
  },
  work: {
    display: true,
    title: "Work Experience",
    experiences: [
      {
        company: "Institut Teknologi Sumatera (ITERA)",
        timeframe: "2019 - Present",
        role: "Lecturer, Informatics Engineering",
        achievements: [
          <>
            Teaches courses spanning systems programming, web development, cryptography, and
            network security.
          </>,
          <>
            Leads the Cyber Security and Pervasive Computing research lab, with grant-funded
            research and prototypes in IoT and cybersecurity.
          </>,
        ],
        images: [],
      },
    ],
  },
  studies: {
    display: true,
    title: "Studies",
    institutions: [
      {
        name: "Institut Teknologi Bandung (ITB)",
        description: <>Master's degree (M.T.) in Computer Science.</>,
      },
      {
        name: "Universitas Diponegoro (UNDIP)",
        description: <>Bachelor's degree (S.Kom.) in Computer Science.</>,
      },
    ],
  },
  technical: {
    display: true,
    title: "Technical skills",
    skills: [
      {
        title: "Cybersecurity & Cryptography",
        description: (
          <>
            Research and teaching in steganography, watermarking, and cryptography for secure
            systems.
          </>
        ),
        images: [],
      },
      {
        title: "IoT & System Design",
        description: (
          <>
            Builds IoT and embedded system prototypes, including smart aquaculture monitoring
            research at ITERA.
          </>
        ),
        images: [],
      },
      {
        title: "Web Development",
        description: <>Builds full-stack web apps with Next.js and NestJS — including this site.</>,
        tags: [
          { name: "JavaScript", icon: "javascript" },
          { name: "Next.js", icon: "nextjs" },
        ],
        images: [],
      },
      {
        title: "Mobile Development",
        description: (
          <>
            Builds cross-platform apps with Flutter, including{" "}
            <SmartLink href="https://cemtrack.id">Cemtrack</SmartLink>, a carbon emission tracking
            app.
          </>
        ),
        tags: [
          { name: "Flutter", icon: "flutter" },
          { name: "Dart", icon: "dart" },
        ],
        images: [],
      },
      {
        title: "Augmented Reality",
        description: (
          <>
            Builds location-based AR web experiences, including{" "}
            <SmartLink href="https://artour-lampung.com">ARTour</SmartLink>, an AR tourism guide
            for Lampung.
          </>
        ),
        tags: [
          { name: "Vite", icon: "vite" },
          { name: "Bootstrap", icon: "bootstrap" },
        ],
        images: [],
      },
    ],
  },
};

const blog: Blog = {
  path: "/blog",
  label: "Blog",
  title: "Writing about software and academia...",
  description: `Read what ${person.name} has been up to recently`,
  // Create new blog posts by adding a new .mdx file to app/blog/posts
  // All posts will be listed on the /blog route
};

const work: Work = {
  path: "/work",
  label: "Work",
  title: `Projects – ${person.name}`,
  description: `Design and dev projects by ${person.name}`,
  // Create new project pages by adding a new .mdx file to app/blog/posts
  // All projects will be listed on the /home and /work routes
};

const contact: Contact = {
  path: "/contact",
  label: "Contact",
  title: `Contact – ${person.name}`,
  description: `Get in touch with ${person.name}`,
};

const gallery: Gallery = {
  path: "/gallery",
  label: "Gallery",
  title: `Photo gallery – ${person.name}`,
  description: `A photo collection by ${person.name}`,
  // Images by https://lorant.one
  // These are placeholder images, replace with your own
  images: [
    {
      src: "/images/gallery/horizontal-1.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-4.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/horizontal-3.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-1.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/vertical-2.jpg",
      alt: "image",
      orientation: "vertical",
    },
    {
      src: "/images/gallery/horizontal-2.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/horizontal-4.jpg",
      alt: "image",
      orientation: "horizontal",
    },
    {
      src: "/images/gallery/vertical-3.jpg",
      alt: "image",
      orientation: "vertical",
    },
  ],
};

export { person, social, newsletter, home, about, blog, work, contact, gallery };
