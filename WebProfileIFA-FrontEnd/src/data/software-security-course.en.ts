// English version of the built-in Software Security course plan
// (software-security-course.ts). Used when the visitor's language is English
// and the admin hasn't entered their own English text for a meeting.
export type SoftwareSecurityMeetingEn = {
  phase: string;
  title: string;
  overview: string;
  objectives: string[];
  topics: string[];
  activity: string;
  deliverable: string;
  assessment: string;
  readingScope?: string;
};

export const softwareSecurityMeetingsEn: Record<number, SoftwareSecurityMeetingEn> = {
  1: {
    phase: "Foundations",
    title: "Software and Security Concepts",
    overview: "What security is, why it must be considered from the start, and how to measure it.",
    objectives: [
      "Explain the meaning of security in general and why security evaluation matters.",
      "Describe the components, characteristics, and types of security in the context of software.",
      "Rebut common software security myths with sound technical arguments.",
      "Explain where Software Security Assurance sits in the development life cycle.",
      "Explain the role of security models and metrics as objective measuring tools.",
    ],
    topics: [
      "The historical roots of computer security regulation, from the Computer Security Act of 1987 to the birth of the Common Criteria",
      "The software perspective: why software security differs from network security",
      "Security components: the CIA triad plus authentication, authorization, auditing, privacy, and non-repudiation",
      "The ten characteristics that make software worth calling secure",
      "The five branches of computer security and seven security myths people still believe",
      "Software Security Assurance and metrics: how to guarantee security and then turn it into numbers",
    ],
    activity:
      "A group discussion dismantling seven security myths with evidence from real incidents, followed by mapping CIA violations in everyday applications and a mini audit of a course project using the ten characteristics of secure software.",
    deliverable:
      "A mini audit report: the scores on the ten characteristics of secure software for one course project, with a one-paragraph improvement plan.",
    assessment:
      "A multiple-choice quiz based on the Chapter 1 Objective-Type Questions on the CIA triad, security controls, and security myths.",
    readingScope: "Chapter 1, pp. 1–22",
  },
  2: {
    phase: "Foundations",
    title: "Software Security Problems",
    overview:
      "The three root causes of software vulnerabilities and the risk management framework used to handle them.",
    objectives: [
      "Explain the three main causes of software security problems.",
      "Distinguish white-box, gray-box, and black-box extensibility mechanisms.",
      "Describe the factors that keep software security lasting over the long term.",
      "Explain the six stages of Cigital's Risk Management Framework.",
      "Relate the security engineering approach to the social impact it creates.",
    ],
    topics: [
      "Three root problems: connectivity, extensibility, and complexity as the main sources of vulnerability",
      "White-box, gray-box, and black-box extensibility mechanisms and their risks",
      "Factors of lasting security: risk management, points of interaction, and knowledge mastery",
      "Security touchpoints: security checkpoints attached to every development artifact",
      "The Cigital Risk Management Framework: six stages that turn continuously",
      "Security engineering as part of engineering, not merely a patch",
    ],
    activity:
      "A case study tracing the root cause of a real security incident in Indonesia, a simulation of running the Cigital RMF on a simple attendance application, and a group debate on the pros and cons of open extensibility.",
    deliverable:
      "A dependency count of your own course project, with a discussion of how many third-party packages the team actually recognises.",
    assessment:
      "A multiple-choice quiz from Sections 2.3–2.5 on the causes of vulnerability, the RMF, and continuous risk management.",
    readingScope: "Chapter 2, pp. 23–48",
  },
  3: {
    phase: "Foundations",
    title: "Threats to Security",
    overview:
      "Recognising types of threats, mapping vulnerabilities, assessing their impact, then drafting sensible protection strategies.",
    objectives: [
      "Explain what a threat is and systematically distinguish its types.",
      "Describe the information security attributes that threats target.",
      "Classify threats by common vulnerabilities and risk level.",
      "Read the CWE Top 25 list and explain how it is compiled.",
      "Carry out threat impact analysis within a risk assessment framework.",
      "Compare various threat protection and mitigation strategies.",
    ],
    topics: [
      "The definition of a threat as a hierarchy: how to group potential losses",
      "Physical and non-physical threats, from fires and natural disasters to trojans, keyloggers, and DDoS",
      "Vulnerability classification: injection flaws, XSS, CSRF, broken authentication, and the like",
      "The CWE Top 25: the list of most impactful weaknesses compiled by MITRE with NIST and NVD",
      "Impact analysis: judging how large a loss each risk could cause",
      "Five mitigation strategies an organisation can apply right away",
    ],
    activity:
      "An audit of physical and non-physical threats on one campus digital service, dissecting one CWE Top 25 entry with vulnerable code examples and their fixes, and an attacker role-play to map misuse scenarios.",
    deliverable:
      "An impact matrix of five important assets of a system, rating the impact on confidentiality, integrity, and availability for each asset.",
    assessment:
      "A multiple-choice quiz from the Chapter 3 Objective-Type Questions on vulnerability classification, the CWE Top 25, and mitigation strategies.",
    readingScope: "Chapter 3, pp. 49–72",
  },
  4: {
    phase: "Metrics & Estimation",
    title: "Software Security Metrics",
    overview:
      "Turning security from opinion into accountable numbers, then using them to make decisions.",
    objectives: [
      "Explain why quantitative measurement is the backbone of building secure software.",
      "List and explain the attributes of a good security metric.",
      "Identify suitable security metrics for each phase of the development life cycle.",
      "Describe the steps in the security metrics development process.",
      "Explain the six stages of the metrics development framework and the role of validation.",
    ],
    topics: [
      "Why metrics are needed: security measurement has so far been ad hoc and qualitative",
      "The traits of a good metric, so it is genuinely useful and not just a number",
      "A collection of security metrics for each phase of the development cycle",
      "Seven steps to build a metrics programme that actually runs",
      "The six-stage framework, from conceptualisation to packaging the metric",
      "Validation: proving a metric measures what it is supposed to measure",
    ],
    activity:
      "Designing a new security metric for one SDLC phase and testing it against the six traits of a good metric, followed by a group debate on choosing between the ideal metric and the pragmatic one.",
    deliverable:
      "A simple dashboard design with three chosen security metrics, including alert thresholds and an explanation of who reads it.",
    assessment:
      "A multiple-choice quiz from Sections 4.3–4.6 on metric validation and the reasons for choosing pragmatic metrics.",
    readingScope: "Chapter 4, pp. 73–94",
  },
  5: {
    phase: "Metrics & Estimation",
    title: "Software Security Estimation",
    overview:
      "Estimating the level of security from the design phase through risk assessment, vulnerability assessment, and software profiling.",
    objectives: [
      "Explain the concept of security estimation and why it starts at the design phase.",
      "Describe the stages of security risk estimation, from identification to mitigation.",
      "Explain the vulnerability assessment framework and its components.",
      "Distinguish the four types of security profiling and apply them to a simple case.",
      "Distinguish measures, metrics, and indicators in the security measurement process.",
    ],
    topics: [
      "Security estimation: why assessment must happen before release, not after",
      "Risk estimation through three core steps: identification, assessment, then mitigation",
      "Vulnerability assessment: a cyclical framework from the initial idea to routine monitoring",
      "Security profiling from four angles: environmental, strategic, technical, and operational",
      "Operation ability: testing evidence and the four steps of estimating a software project",
      "The measurement process: distinguishing measures, metrics, and indicators in practice",
    ],
    activity:
      "Filling in a risk matrix for five campus information system assets, building a four-angle security profile for a mobile application, and a group discussion on the real conditions that make project estimates so often miss.",
    deliverable:
      "A two-layer dashboard design with three management indicators, the technical metrics supporting them, and the decisions each indicator can inform.",
    assessment:
      "A multiple-choice quiz from Sections 5.2–5.4 on the stages of vulnerability assessment and why results can't be copied between organisations.",
    readingScope: "Chapter 5, pp. 95–120",
  },
  6: {
    phase: "Building Secure Systems",
    title: "Secure Software Architecture",
    overview:
      "Placing security controls at the right spot through architecture design, security models, and proven design principles.",
    objectives: [
      "Explain what software architecture is and its role in controlling complexity.",
      "List the key attributes of a software security architecture.",
      "Compare various security models and their characteristics.",
      "Describe the stages of the security architecture process, from start to monitoring.",
      "Apply secure design principles based on simplicity, separation, and restriction.",
    ],
    topics: [
      "Software architecture: controlling design complexity through clear structure and principles",
      "The quality attributes that matter most when an architecture is evaluated",
      "Layered security architecture: hardware, logical models, up to impact quantification",
      "Security models: Lattice, State Machine, Noninterference, Bell-LaPadula, and others",
      "The architecture process, from architectural risk assessment to operational monitoring",
      "Secure design best practices from Saltzer & Schroeder and other researchers",
    ],
    activity:
      "Drawing the architecture of a course project and marking where security controls go, choosing suitable security models for a medical records system and a collaboration app, and a group debate on simple versus complete architecture.",
    deliverable:
      "An architecture diagram swapped between groups to find one authorisation point that can be bypassed without touching code, with a proposed design fix.",
    assessment:
      "A multiple-choice quiz from Sections 6.4–6.6 on security models and the three pillars of security architecture.",
    readingScope: "Chapter 6, pp. 121–138",
  },
  7: {
    phase: "Building Secure Systems",
    title: "Software Security Assurance",
    overview:
      "Building a planned assurance programme: from recognising problems, review, and training to a cybersecurity assurance framework.",
    objectives: [
      "Explain what software security assurance is and the scope of its activities.",
      "List the goals and responsibilities in a security assurance programme.",
      "Describe the five stages of building a security assurance programme.",
      "Explain the components of an information security assurance framework.",
      "Explain the structure of a comprehensive cybersecurity assurance framework.",
    ],
    topics: [
      "What assurance is: a planned set of activities to make sure software is secure",
      "Six goals of an assurance programme and who bears responsibility",
      "Building an assurance programme in five stages: recognition, review, categorisation, estimation, and training",
      "The information security assurance framework: six components from risk management to performance management",
      "Training programmes: three kinds of training every software development organisation must have",
      "The cybersecurity assurance framework and its four pillars",
    ],
    activity:
      "Drafting a five-stage assurance programme plan for a fictional start-up, comparing the ISO 27001, NIST SP 800-53, COBIT, and PCI DSS frameworks, and a simulated response to a campus system data leak scenario.",
    deliverable:
      "A design of three security training syllabi matching the three assurance goals, with key topics and how to measure success.",
    assessment:
      "A multiple-choice quiz from Sections 7.2–7.4 on assurance responsibilities and the components of incident response.",
    readingScope: "Chapter 7, pp. 139–158",
  },
  8: {
    phase: "Building Secure Systems",
    title: "Secure Software Development Process",
    overview:
      "Embedding security in every SDLC phase, from requirements to maintenance, using Microsoft SDL and OWASP SAMM as references.",
    objectives: [
      "Explain what secure development is and why security can't be added afterwards.",
      "Describe the stages of the Microsoft Secure Development Life Cycle.",
      "Explain the structure of the OWASP Software Assurance Maturity Model.",
      "List the security steps for all six phases of the development life cycle.",
      "Choose the right action for each step based on the action table in the reference book.",
    ],
    topics: [
      "Secure development: why security must be part of the system, not a patch at the end",
      "Microsoft SDL: seven standard steps opened to the public since 2008",
      "OWASP SAMM: an open-source maturity model with three achievement levels at each step",
      "An integrated framework: six security phases attached to the development life cycle",
      "Phase-by-phase security steps: requirements, design, coding, testing, deployment, and maintenance",
      "The action table: a list of concrete actions at each development step",
    ],
    activity:
      "Mapping the activities of your own programming project to the six secure development phases, comparing Microsoft SDL and OWASP SAMM for small and large teams, and a code review simulation using the code review steps from the reference book.",
    deliverable:
      "Five security requirements rewritten to have clear pass criteria, each tied to one threat and one verification test case.",
    assessment:
      "A multiple-choice quiz from Sections 8.2–8.5 on the SDLC phases and why security is hard to add in the final stage.",
    readingScope: "Chapter 8, pp. 159–178",
  },
  9: {
    phase: "Security Testing",
    title: "Software Security Testing",
    overview:
      "Testing a system from an attacker's point of view: from drafting the test strategy to reporting the results and choosing tools.",
    objectives: [
      "Distinguish software testing in general from security testing.",
      "Explain the goals and scope of the software security testing process.",
      "Describe the seven stages of the integrated approach to security testing.",
      "Design security test cases from four different perspectives.",
      "Recognise the types of security testing tools and what they are for.",
    ],
    topics: [
      "Software testing: basic definitions and the functional and non-functional split",
      "Security testing: why security defects are among the hardest classes of defect to handle",
      "A security testing process that works in two layers: compliance and technical",
      "An integrated seven-stage approach, from test strategy to closure report",
      "Designing test cases from four angles: positive, negative, real-world scenarios, and boundary conditions",
      "Testing tools: the kinds of aids used to scan for and find vulnerabilities",
    ],
    activity:
      "Drafting a security test plan for a simple login feature, designing test cases from four perspectives, and a group discussion on the limits of automated testing tools compared with human analysis.",
    deliverable:
      "Eight ordered test cases for a chosen module, with the reason for the execution order and the defects each case covers, saved for reuse in Session 10.",
    assessment:
      "A multiple-choice quiz from Sections 9.5–9.6 on security defect classes and the stages of choosing testing tools.",
    readingScope: "Chapter 9, pp. 179–202",
  },
  10: {
    phase: "Security Testing",
    title: "Case Study: Applying Security Testing",
    overview:
      "Optimising the order of test cases for a mobile payment wallet application using an Ant Colony Optimization approach.",
    objectives: [
      "Explain the goals and planning of security testing in a real case.",
      "Describe the seven stages of the security test case optimisation framework.",
      "Explain the module structure of a mobile payment wallet application as the test subject.",
      "Explain the working steps of an Ant Colony Optimization-based algorithm.",
      "Read the results of comparing ordering techniques using the APFD metric.",
    ],
    topics: [
      "Test planning: finding security defects before the system reaches end users",
      "A seven-stage optimisation framework, from the test plan specification to review and revision",
      "The wallet case study: seven modules of a payment wallet application as the test subject",
      "The Ant Colony Optimization algorithm: ten steps of ant-colony-based test case ordering",
      "Results and comparison of five ordering techniques using the APFD metric",
      "Automated testing: the role of automated tools and their effect on user trust",
    ],
    activity:
      "Manually ordering five fictional test cases and comparing them with a random order, computing a simple APFD from five test cases and five defects, and dissecting the security risks of one of the seven wallet application modules.",
    deliverable:
      "The test cases from Session 9 with their defect coverage mapped and then re-ordered efficiently, with a one-paragraph reason for the order.",
    assessment:
      "A multiple-choice quiz from Sections 10.5–10.7 on the two main quantities of the ordering algorithm and the testing case study subject.",
    readingScope: "Chapter 10, pp. 203–222",
  },
  11: {
    phase: "Application & Governance",
    title: "Case Study: Applying Security",
    overview:
      "Measuring vulnerability in object-oriented design through measurable metrics, then validating them on ATM software.",
    objectives: [
      "Explain the link between design complexity and software security attributes.",
      "Describe how the vulnerability detection and analysis framework works in the design phase.",
      "Explain the definitions and meaning of the AVR, CIVPF, VCC, and VA metrics.",
      "Read the metric calculation results in the ATM software case study.",
      "Explain the concept of analyzability and its role in maintaining quality products.",
    ],
    topics: [
      "Complexity and security: how design complexity relates to product security",
      "The detection framework: detecting and analysing vulnerabilities in the design phase iteratively",
      "The AVR, CIVPF, VCC, and VA vulnerability metrics as measures for object-oriented design",
      "The ATM case study: applying the metrics to the class hierarchy of ATM machine software",
      "A CIA perspective through the five-phase SQFC framework for quantifying security",
      "Analyzability: decomposing the design so defects are easier to diagnose",
    ],
    activity:
      "Computing the AVR metric on the class diagram of your own project, reading the changes in CIVPF, VCC, and VA values in the case study tables, and mapping vulnerability propagation paths through inheritance and coupling in one project module.",
    deliverable:
      "A class diagram of one module with the vulnerability propagation paths marked, plus two proposed design changes to limit their spread.",
    assessment:
      "A multiple-choice quiz from Sections 11.4–11.5 on the SQFC framework and why the AVR value doesn't change in the case study.",
    readingScope: "Chapter 11, pp. 223–264",
  },
  12: {
    phase: "Application & Governance",
    title: "Security Knowledge, Management, and Governance",
    overview:
      "Managing security knowledge, governing the organisation, and seeing how a country applies it through e-governance programmes.",
    objectives: [
      "Explain the concept of secure knowledge management and its three phases.",
      "Describe what security governance is and the traits of effective governance.",
      "Explain the ESSF framework and its components.",
      "List the main concerns in secure project management.",
      "Distinguish process measurement from product measurement in software security.",
      "Explain how security governance is applied in digital government programmes.",
    ],
    topics: [
      "Secure knowledge management: the three KMS phases and how to protect the store of intellectual assets",
      "Security governance: the ISACA definition and eleven traits of effective security governance",
      "ESSF: a framework that aligns people, knowledge, technology, and activities",
      "Secure project management: five main concerns in managing a secure project",
      "Protecting information from four angles: audit, operational resilience, law, and engineering",
      "A national case study: NeGP and Digital India as examples of governance at national scale",
    ],
    activity:
      "Assessing one organisation's security governance using the book's reference tables, building a development team's security knowledge flow and mapping it to the three KMS phases, and a case study comparing the security challenges of Indonesia's digital government programmes with NeGP and Digital India.",
    deliverable:
      "A roles and responsibilities map for a six-person team using the five ESSF elements, with a short communication plan.",
    assessment:
      "A multiple-choice quiz from Sections 12.3–12.6 on the focus of SDLC stages and the authority to handle low risks.",
    readingScope: "Chapter 12, pp. 265–292",
  },
  13: {
    phase: "Research & Future Directions",
    title: "Security Estimation Research Trends",
    overview:
      "Looking ahead: multidimensional estimation approaches, eight cybersecurity trends, and research opportunities that remain wide open.",
    objectives: [
      "Explain the four software security estimation approaches and their characteristics.",
      "Describe current research directions in software security estimation.",
      "List and explain eight emerging cybersecurity trends.",
      "Explain the prospects for the future development of software security.",
      "Identify the research opportunities still open in software security.",
    ],
    topics: [
      "The multidimensional approach: four families of estimation methods and the strengths of each",
      "Current estimation research directions: AHP-Fuzzy, Bayesian prioritisation, and Fuzzy ANP-TOPSIS",
      "Eight cybersecurity trends, from the cyber-security mesh to privacy-enhancing computation",
      "Remote work: how hybrid working patterns change an organisation's attack surface",
      "Future prospects: development procedures, awareness campaigns, and tiered training",
      "Research opportunities: gaps you can take on for a final project",
    ],
    activity:
      "Searching recent publications for one of the eight cybersecurity trends and formulating an unanswered research question, comparing algorithmic and non-algorithmic estimation results on one project, and building a concept map linking the thirteen sessions of the semester.",
    deliverable:
      "A security awareness campaign design for ITERA students, with the media and how to measure success, as the closing piece of the book-based materials.",
    assessment:
      "A multiple-choice quiz from Sections 13.2–13.4 on cybersecurity trends and non-algorithmic estimation methods.",
    readingScope: "Chapter 13, pp. 293–305",
  },
  14: {
    phase: "Verification",
    title: "Secure Code Review and DevSecOps Pipeline",
    overview:
      "Combining human judgement that understands the business context with pipeline automation to prevent security regressions from the pull request onward.",
    objectives: [
      "Perform code review based on data flow, threats, and business logic.",
      "Design proportionate security checks in CI/CD.",
      "Set the policy for gates, exceptions, evidence, and ownership.",
    ],
    topics: [
      "Baseline review, diff-based review, and threat-based review",
      "Source-to-sink analysis and trust boundary inspection",
      "Reviewing authentication, authorisation, input, crypto, errors, and business logic",
      "The pipeline: linting, tests, SAST, SCA, secret scanning, artifact signing, and deploy gates",
      "Security champions, pull-request checklists, and metrics that are hard to game",
    ],
    activity:
      "Peer secure code review on a simulated pull request and designing a security pipeline for that repository.",
    deliverable: "Review comments, fix patches, and a CI/CD diagram with security gates.",
    assessment:
      "Depth of review, relevance of comments, quality of patches, and how well the gates balance with the delivery flow.",
  },
  15: {
    phase: "Operations & Remediation",
    title: "Vulnerability Management and Incident Response",
    overview:
      "Managing vulnerabilities from discovery to closure and preparing a coordinated response when a software weakness is exploited.",
    objectives: [
      "Prioritise vulnerabilities by exploitability, exposure, asset, and business impact.",
      "Draft a flow for disclosure, triage, remediation, retest, and communication.",
      "Produce incident lessons that improve processes and controls.",
    ],
    topics: [
      "Vulnerability intake, ownership, SLAs, exceptions, and risk acceptance",
      "CVSS as one input, not the only decision",
      "Coordinated vulnerability disclosure and security advisories",
      "The incident lifecycle: prepare, detect, contain, eradicate, recover, and learn",
      "Root-cause analysis, variant analysis, and updating the secure SDLC",
    ],
    activity:
      "A tabletop exercise for a critical vulnerability in a production application, including technical decisions and stakeholder communication.",
    deliverable:
      "A remediation plan, incident timeline, communication draft, and a list of preventive actions.",
    assessment:
      "Risk-based prioritisation, clarity of ownership, completeness of the response, and quality of the lessons learned.",
  },
  16: {
    phase: "Final Evaluation",
    title: "Project Presentation and End-to-End Security Evaluation",
    overview:
      "Demonstrating the application of security across the life cycle through mutually traceable artefacts: requirements, threat model, design, implementation, testing, and operations plan.",
    objectives: [
      "Defend security decisions based on risk and evidence.",
      "Show traceability from threats to controls and tests.",
      "Evaluate the effectiveness of the solution and draft an improvement plan.",
    ],
    topics: [
      "End-to-end secure software development review",
      "Demonstrating controls and negative security tests",
      "Traceability matrix: requirement–threat–control–test–evidence",
      "Residual risk and the limits of the solution",
      "Process retrospective and a security improvement roadmap",
    ],
    activity:
      "Project presentation and demonstration, technical Q&A, peer review, and individual reflection.",
    deliverable:
      "The final project package: report, source code, test evidence, traceability matrix, and presentation.",
    assessment:
      "Technical quality, consistency of artefacts, validity of evidence, communication, and the ability to address residual risk.",
  },
};

/** Phase names shared by several meetings, for the phase chip on the pages. */
export const softwareSecurityPhaseEn: Record<string, string> = {
  Fondasi: "Foundations",
  "Metrik & Estimasi": "Metrics & Estimation",
  "Membangun Sistem Aman": "Building Secure Systems",
  "Pengujian Keamanan": "Security Testing",
  "Penerapan & Tata Kelola": "Application & Governance",
  "Riset & Arah Masa Depan": "Research & Future Directions",
  Verifikasi: "Verification",
  "Operasi & Perbaikan": "Operations & Remediation",
  "Evaluasi Akhir": "Final Evaluation",
  "Materi Kuliah": "Course Materials",
};
