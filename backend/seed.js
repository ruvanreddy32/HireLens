require('dotenv').config();
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('ERROR: DATABASE_URL is not set in environment or .env file');
  process.exit(1);
}
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function seed() {
  console.log('--- Starting HireLens India Tech Roles Database Seed ---');

  // 1. Clean existing data in order
  console.log('Cleaning up existing records...');
  await prisma.applicationNote.deleteMany({});
  await prisma.resume.deleteMany({});
  await prisma.jobApplication.deleteMany({});
  await prisma.job.deleteMany({});
  await prisma.user.deleteMany({});

  const hashedPassword = await bcrypt.hash('password123', 12);

  // 2. Create Recruiters
  const recruiter = await prisma.user.create({
    data: {
      name: 'Alex Morgan',
      email: 'alex.morgan@acmecorp.com',
      password: hashedPassword,
      role: 'RECRUITER',
    },
  });

  const recruiterPriya = await prisma.user.create({
    data: {
      name: 'Priya Sharma',
      email: 'priya.sharma@hirelens.in',
      password: hashedPassword,
      role: 'RECRUITER',
    },
  });
  console.log(`Created recruiters: ${recruiter.name} (${recruiter.email}), ${recruiterPriya.name}`);

  // Create demo job seeker for frontend demo login compatibility
  await prisma.user.create({
    data: {
      name: 'Elena Rostova',
      email: 'elena.rostova@design.io',
      password: hashedPassword,
      role: 'JOB_SEEKER',
    },
  });

  // 3. Create 6 High-Impact India Tech Jobs
  console.log('Creating 6 India Tech Requisitions...');

  const jobBackend = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Senior Backend Engineer (Go & Distributed Systems)',
      description: 'Architect and scale low-latency payment processing, consensus engines, and microservices in Go & Kubernetes handling 100k+ TPS.',
      location: 'Bengaluru, Karnataka',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      minExperience: 4,
      maxExperience: 8,
      education: "B.Tech / M.Tech in Computer Science (IIT/NIT/BITS or equivalent)",
      requiredSkills: ['Go', 'Distributed Systems', 'Kafka', 'PostgreSQL', 'Docker', 'Kubernetes'],
      preferredSkills: ['gRPC', 'Redis', 'AWS', 'Cassandra'],
      minSalary: 2400000,
      maxSalary: 3800000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  const jobFullStack = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Staff Full-Stack Engineer (React, TypeScript & Node.js)',
      description: 'Lead end-to-end architecture of B2B fintech SaaS interfaces, real-time analytics engines, and resilient Node.js services.',
      location: 'Gurugram, Haryana',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      minExperience: 5,
      maxExperience: 9,
      education: "B.Tech in Computer Science / Information Technology or equivalent",
      requiredSkills: ['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL', 'TailwindCSS'],
      preferredSkills: ['GraphQL', 'Redis', 'Micro-frontends', 'CI/CD'],
      minSalary: 2800000,
      maxSalary: 4500000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  const jobGenAI = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Lead Generative AI & Machine Learning Engineer',
      description: 'Architect enterprise agentic workflows, domain-specific SLMs, and sub-100ms retrieval-augmented generation pipelines.',
      location: 'Bengaluru, Karnataka',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      minExperience: 4,
      maxExperience: 8,
      education: "B.Tech / M.Tech / MS in CS, AI, or Data Science (IISc, IIT, IIIT)",
      requiredSkills: ['Python', 'PyTorch', 'LangChain', 'Vector Databases', 'LLM Fine-tuning', 'FastAPI'],
      preferredSkills: ['vLLM', 'Triton Inference Server', 'HuggingFace', 'Docker', 'RAG Architecture'],
      minSalary: 3200000,
      maxSalary: 5200000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  const jobDevOps = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Staff DevOps & Cloud Platform Engineer (AWS & K8s)',
      description: 'Build zero-trust multi-region Kubernetes platform, automated Canary deployment operators, and automated observability topologies.',
      location: 'Pune, Maharashtra',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      minExperience: 6,
      maxExperience: 11,
      education: "B.Tech in Computer Science, IT, or Electronics",
      requiredSkills: ['Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Prometheus & Grafana', 'Helm'],
      preferredSkills: ['ArgoCD', 'Istio Service Mesh', 'eBPF', 'Python / Bash'],
      minSalary: 3000000,
      maxSalary: 4800000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  const jobFrontend = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Senior Frontend Engineer (Web Performance & Architecture)',
      description: 'Drive Core Web Vitals optimization (LCP < 1.0s, zero INP regressions), modular design token libraries, and offline-first client architecture.',
      location: 'Hyderabad, Telangana',
      workMode: 'HYBRID',
      employmentType: 'FULL_TIME',
      minExperience: 3,
      maxExperience: 7,
      education: "Bachelor's in Engineering or equivalent practical experience",
      requiredSkills: ['React', 'TypeScript', 'Web Performance Optimization', 'State Management', 'CSS Architecture'],
      preferredSkills: ['Next.js SSR', 'Web Vitals', 'Testing Library / Jest', 'Design Systems'],
      minSalary: 2000000,
      maxSalary: 3400000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  const jobDataPlatform = await prisma.job.create({
    data: {
      recruiterId: recruiter.id,
      title: 'Data Platform & Streaming Engineer (Kafka & ClickHouse)',
      description: 'Power real-time event ingestion pipes processing 500M+ daily events for fraud detection, pricing engines, and executive metrics.',
      location: 'Remote - India',
      workMode: 'REMOTE',
      employmentType: 'FULL_TIME',
      minExperience: 4,
      maxExperience: 8,
      education: "B.Tech / M.Tech in CS or Information Science",
      requiredSkills: ['Apache Kafka', 'ClickHouse', 'Apache Spark', 'Python', 'SQL', 'Data Warehousing'],
      preferredSkills: ['Flink', 'dbt', 'Airflow', 'Apache Iceberg'],
      minSalary: 2500000,
      maxSalary: 4200000,
      isActive: true,
      status: 'ACTIVE',
    },
  });

  console.log('6 Tech Jobs created successfully in PostgreSQL.');

  // 4. Candidate Definitions (33 realistic Indian tech candidates)
  const candidateDefs = [
    // --- JOB 1: Backend Engineer (Go & Distributed Systems) ---
    {
      job: jobBackend,
      name: 'Aditi Rao',
      email: 'aditi.rao@gmail.com',
      status: 'SHORTLISTED',
      scores: { skills: 96, experience: 94, project: 95, proofOfWork: 92 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Software Engineer (Backend)',
        company: 'Razorpay',
        yearsExp: 6.2,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-emerald-100 text-emerald-700',
        initials: 'AR',
        phone: '+91 98450 18294',
        portfolioUrl: 'https://aditirao.dev',
        githubUrl: 'https://github.com/aditi-rao',
        linkedinUrl: 'https://linkedin.com/in/aditi-rao-dev',
        matchedSkills: ['Go', 'Distributed Systems', 'Kafka', 'PostgreSQL', 'Docker', 'Kubernetes'],
        missingSkills: [],
        bonusSkills: ['gRPC', 'Redis', 'AWS'],
        proofOfWorkDetails: {
          codeRepos: 95,
          liveDeployments: 92,
          problemSolving: 94,
          hackathons: 90,
          verifiedLinks: [
            { label: 'Distributed Raft Consensus Engine in Go (680 stars)', url: 'https://github.com/aditi-rao/raft-consensus-go', verified: true },
            { label: 'Razorpay Engineering Blog: Scaling UPI Payments to 12k TPS', url: 'https://engineering.razorpay.com/scaling-upi', verified: true },
            { label: 'ETHIndia 2023 Infrastructure Track Finalist', url: 'https://ethindia2023.devfolio.co/projects', verified: true }
          ],
          hackathonWins: ['ETHIndia 2023 Finalist', 'Razorpay FTX Hackathon Winner 2022']
        },
        experienceHistory: [
          { company: 'Razorpay', role: 'Senior Software Engineer', period: '2021 – Present (3.5 yrs)', highlights: 'Core contributor to instant refund settlement ledger processing ₹250Cr daily.' },
          { company: 'Juspay', role: 'Backend Engineer', period: '2019 – 2021 (2.7 yrs)', highlights: 'Engineered high-concurrency payment routing microservices in Go and gRPC.' }
        ],
        education: 'B.Tech in Computer Science, IIT Madras (2019)',
        aiSummary: {
          whatHappened: 'Top 1% candidate for distributed systems with verifiable open-source consensus and fintech production experience.',
          why: 'Demonstrates deep Go memory semantics, concurrency tuning, and high-throughput Kafka partitioning knowledge.',
          whatItMeans: 'Ready for principal-level ownership of core ledger infrastructure with immediate zero-ramp impact.',
          suggestedQuestions: [
            'How do you prevent split-brain states in multi-region Raft cluster deployments during network partitions?',
            'Describe how you profiled and resolved Go GC pause latency bottlenecks in Razorpay transaction pipelines.'
          ]
        },
        notes: [
          { id: 'n1', author: 'Alex Morgan', date: 'Yesterday at 4:30 PM', text: 'Strong culture fit. Highly impressed with her Raft implementation and clarity on transaction isolation.' }
        ]
      }
    },
    {
      job: jobBackend,
      name: 'Karthik Sundaram',
      email: 'karthik.sundaram@gmail.com',
      status: 'REVIEWING',
      scores: { skills: 92, experience: 91, project: 90, proofOfWork: 89 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'SDE-3 (Delivery Platform)',
        company: 'Swiggy',
        yearsExp: 5.5,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-blue-100 text-blue-700',
        initials: 'KS',
        phone: '+91 97412 84920',
        portfolioUrl: 'https://karthiks.me',
        githubUrl: 'https://github.com/karthik-sundaram',
        linkedinUrl: 'https://linkedin.com/in/karthik-sundaram-tech',
        matchedSkills: ['Go', 'Kafka', 'PostgreSQL', 'Distributed Systems', 'Docker'],
        missingSkills: [],
        bonusSkills: ['Redis', 'Cassandra', 'gRPC'],
        proofOfWorkDetails: {
          codeRepos: 88,
          liveDeployments: 90,
          problemSolving: 92,
          hackathons: 85,
          verifiedLinks: [
            { label: 'High-Throughput Geo-Hashing Dispatcher in Go', url: 'https://github.com/karthik-sundaram/geo-dispatch', verified: true },
            { label: 'Swiggy Bytes: Re-architecting Order Allocation for 10M Orders/Day', url: 'https://bytes.swiggy.com/order-allocation-scale', verified: true }
          ],
          hackathonWins: ['Swiggy Tech Jam 1st Runner Up (2023)']
        },
        experienceHistory: [
          { company: 'Swiggy', role: 'SDE-3 (Backend)', period: '2022 – Present (2.8 yrs)', highlights: 'Led order state machine refactor reducing allocation latency by 45%.' },
          { company: 'Ola', role: 'Software Engineer', period: '2020 – 2022 (2.7 yrs)', highlights: 'Built driver telemetry ingestion pipeline handling 50k GPS pings per second.' }
        ],
        education: 'B.E. in Computer Science, BITS Pilani (2020)',
        aiSummary: {
          whatHappened: 'Strong distributed systems background in hyper-growth consumer platforms.',
          why: 'Experienced in handling high-velocity stateful workloads with distributed caching and geo-partitioning.',
          whatItMeans: 'Excellent hire for fast-paced platform engineering; strong operational debugging background.',
          suggestedQuestions: [
            'How do you manage cache invalidation across distributed Redis clusters when geo-spatial boundaries shift?'
          ]
        },
        notes: [
          { id: 'n2', author: 'Alex Morgan', date: '2 days ago', text: 'Scheduled technical round 2 with Systems Architect.' }
        ]
      }
    },
    {
      job: jobBackend,
      name: 'Arpit Gupta',
      email: 'arpit.gupta@juspay.in',
      status: 'SHORTLISTED',
      scores: { skills: 88, experience: 87, project: 89, proofOfWork: 86 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Module Lead (Payment Gateway)',
        company: 'Juspay',
        yearsExp: 4.8,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-purple-100 text-purple-700',
        initials: 'AG',
        phone: '+91 99002 71829',
        portfolioUrl: 'https://arpitg.tech',
        githubUrl: 'https://github.com/arpitgupta-dev',
        linkedinUrl: 'https://linkedin.com/in/arpit-gupta-dev',
        matchedSkills: ['Go', 'Distributed Systems', 'PostgreSQL', 'Docker', 'Kubernetes'],
        missingSkills: [],
        bonusSkills: ['Cassandra', 'gRPC', 'Redis'],
        proofOfWorkDetails: {
          codeRepos: 86,
          liveDeployments: 88,
          problemSolving: 90,
          hackathons: 82,
          verifiedLinks: [
            { label: 'Distributed Card Tokenization Engine (Go + PostgreSQL)', url: 'https://github.com/arpitgupta-dev/token-shield', verified: true }
          ],
          hackathonWins: ['NITK HackVerse 2020 Winner']
        },
        experienceHistory: [
          { company: 'Juspay', role: 'Module Lead', period: '2021 – Present (3.5 yrs)', highlights: 'Architected zero-downtime card tokenization engine compliant with RBI guidelines.' },
          { company: 'InMobi', role: 'Backend Developer', period: '2020 – 2021 (1.3 yrs)', highlights: 'Implemented high-speed real-time bidder microservices.' }
        ],
        education: 'B.Tech in Computer Science, NIT Surathkal (2020)',
        aiSummary: {
          whatHappened: 'Fintech compliance and low-latency infrastructure specialist with proven reliability credentials.',
          why: 'Architected critical fintech payment flows with strict idempotency and zero-data-loss guarantees.',
          whatItMeans: 'High reliability engineer well-suited for mission-critical core banking and fintech rails.',
          suggestedQuestions: ['Explain how you ensure idempotency in payment processing over unreliable network links.']
        },
        notes: []
      }
    },
    {
      job: jobBackend,
      name: 'Tanmay Deshmukh',
      email: 'tanmay.deshmukh@gmail.com',
      status: 'APPLIED',
      scores: { skills: 80, experience: 76, project: 82, proofOfWork: 78 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Software Engineer',
        company: 'PhonePe',
        yearsExp: 3.8,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-amber-100 text-amber-800',
        initials: 'TD',
        phone: '+91 96192 48102',
        portfolioUrl: 'https://tanmay.io',
        githubUrl: 'https://github.com/tanmay-deshmukh',
        linkedinUrl: 'https://linkedin.com/in/tanmay-deshmukh',
        matchedSkills: ['Go', 'PostgreSQL', 'Docker', 'Distributed Systems'],
        missingSkills: ['Kubernetes'],
        bonusSkills: ['Redis', 'gRPC'],
        proofOfWorkDetails: {
          codeRepos: 80,
          liveDeployments: 76,
          problemSolving: 88,
          hackathons: 70,
          verifiedLinks: [
            { label: 'Distributed Rate Limiter with Sliding Window in Go', url: 'https://github.com/tanmay-deshmukh/go-rate-limiter', verified: true },
            { label: 'LeetCode Profile: 650+ Problems Solved (Guardian Rank)', url: 'https://leetcode.com/tanmay_d', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'PhonePe', role: 'Software Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Worked on merchant settlement batch workflows and reconciliation.' }
        ],
        education: 'B.Tech in Computer Science, COEP Pune (2021)',
        aiSummary: {
          whatHappened: 'Solid algorithmic foundations and production experience in transactional databases.',
          why: 'Good Go proficiency, but slightly lower on complex distributed cluster consensus experience.',
          whatItMeans: 'Solid mid-level backend engineer; may need mentorship on multi-datacenter consensus.',
          suggestedQuestions: ['How would you implement a distributed lock in Redis and what are its failure modes?']
        },
        notes: []
      }
    },
    {
      job: jobBackend,
      name: 'Pooja Reddy',
      email: 'pooja.reddy@gmail.com',
      status: 'REVIEWING',
      scores: { skills: 86, experience: 88, project: 84, proofOfWork: 82 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Backend Engineer (Platform)',
        company: 'Postman',
        yearsExp: 5.0,
        location: 'Hyderabad, TS',
        avatarColor: 'bg-teal-100 text-teal-800',
        initials: 'PR',
        phone: '+91 94401 29481',
        portfolioUrl: 'https://poojareddy.dev',
        githubUrl: 'https://github.com/pooja-reddy',
        linkedinUrl: 'https://linkedin.com/in/pooja-reddy-swe',
        matchedSkills: ['Go', 'Kubernetes', 'Kafka', 'PostgreSQL', 'Docker'],
        missingSkills: [],
        bonusSkills: ['Redis', 'AWS'],
        proofOfWorkDetails: {
          codeRepos: 84,
          liveDeployments: 82,
          problemSolving: 85,
          hackathons: 80,
          verifiedLinks: [
            { label: 'Open-Source Mock Server Engine (Go & WebSockets)', url: 'https://github.com/pooja-reddy/mock-flow', verified: true }
          ],
          hackathonWins: ['Smart India Hackathon 2020 Winner']
        },
        experienceHistory: [
          { company: 'Postman', role: 'Backend Engineer', period: '2022 – Present (2.5 yrs)', highlights: 'Engineered high-throughput webhook dispatch system delivering 20M events daily.' },
          { company: 'Persistent Systems', role: 'Software Engineer', period: '2020 – 2022 (2.5 yrs)', highlights: 'Built REST APIs and containerized microservices in Go and Docker.' }
        ],
        education: 'B.Tech in Computer Science, IIIT Hyderabad (2020)',
        aiSummary: {
          whatHappened: 'Comprehensive developer tooling and API platform experience with solid systems programming skills.',
          why: 'Direct contributions to developer API platforms and webhook reliability systems.',
          whatItMeans: 'Great fit for developer-focused or integration-heavy backend roles.',
          suggestedQuestions: ['Explain the trade-offs between push and pull models in webhook delivery architectures.']
        },
        notes: [
          { id: 'n3', author: 'Alex Morgan', date: 'Today at 11:15 AM', text: 'Candidate open to hybrid Bangalore relocation.' }
        ]
      }
    },
    {
      job: jobBackend,
      name: 'Rishabh Jain',
      email: 'rishabh.jain@tcs.com',
      status: 'REJECTED',
      scores: { skills: 52, experience: 48, project: 50, proofOfWork: 45 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Insufficient years of experience with distributed systems (2.0 yrs vs 4.0 yrs required)',
        'Missing core prerequisites: Go programming and production Kubernetes orchestration'
      ],
      parsed: {
        role: 'Systems Engineer',
        company: 'Tata Consultancy Services',
        yearsExp: 2.0,
        location: 'Pune, MH',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'RJ',
        phone: '+91 91234 56789',
        portfolioUrl: null,
        githubUrl: 'https://github.com/rishabhjain-tech',
        linkedinUrl: 'https://linkedin.com/in/rishabh-jain-tcs',
        matchedSkills: ['PostgreSQL'],
        missingSkills: ['Go', 'Distributed Systems', 'Kafka', 'Kubernetes'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 45,
          liveDeployments: 40,
          problemSolving: 55,
          hackathons: 40,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Tata Consultancy Services', role: 'Systems Engineer', period: '2023 – Present (2.0 yrs)', highlights: 'Maintained enterprise Java Spring Boot banking application.' }
        ],
        education: 'B.Tech in IT, VIT Vellore (2023)',
        aiSummary: {
          whatHappened: 'Application automatically flagged by knockout criteria due to experience and stack gap.',
          why: 'Candidate has 2 years of enterprise maintenance experience primarily in Java rather than Go and distributed systems.',
          whatItMeans: 'Does not meet Senior-level threshold for distributed systems.',
          suggestedQuestions: []
        },
        notes: []
      }
    },

    // --- JOB 2: Staff Full-Stack Engineer (React, TypeScript & Node.js) ---
    {
      job: jobFullStack,
      name: 'Rohan Verma',
      email: 'rohan.verma@zomato.com',
      status: 'SHORTLISTED',
      scores: { skills: 97, experience: 96, project: 95, proofOfWork: 94 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Lead Software Engineer (Web)',
        company: 'Zomato',
        yearsExp: 7.5,
        location: 'Gurugram, HR',
        avatarColor: 'bg-indigo-100 text-indigo-700',
        initials: 'RV',
        phone: '+91 98110 39281',
        portfolioUrl: 'https://rohanverma.dev',
        githubUrl: 'https://github.com/rohan-verma',
        linkedinUrl: 'https://linkedin.com/in/rohan-verma-lead',
        matchedSkills: ['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL', 'TailwindCSS'],
        missingSkills: [],
        bonusSkills: ['Micro-frontends', 'Redis', 'GraphQL', 'CI/CD'],
        proofOfWorkDetails: {
          codeRepos: 96,
          liveDeployments: 95,
          problemSolving: 92,
          hackathons: 92,
          verifiedLinks: [
            { label: 'Next.js Conf 2024: Zero-JS Hydration on Consumer E-commerce', url: 'https://nextjs.org/conf/talks/rohan-verma', verified: true },
            { label: 'Open-Source Micro-Frontend Router for React 19', url: 'https://github.com/rohan-verma/micro-nexus', verified: true }
          ],
          hackathonWins: ['Zomato Hackathon 2023 Grand Prize', 'Smart India Hackathon 2018 Winner']
        },
        experienceHistory: [
          { company: 'Zomato', role: 'Lead Software Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Led web frontend architecture for Zomato web serving 1.2M daily active sessions.' },
          { company: 'MakeMyTrip', role: 'Senior Frontend Engineer', period: '2018 – 2021 (3.7 yrs)', highlights: 'Built hotel booking progressive web app with instant offline search caching.' }
        ],
        education: 'B.Tech in Computer Science, DTU Delhi (2018)',
        aiSummary: {
          whatHappened: 'Elite Staff-level Full-Stack architect with demonstrated scale in high-concurrency consumer applications.',
          why: 'Deep expertise in server-driven UI, SSR performance tuning, and high-scale Node.js backend orchestration.',
          whatItMeans: 'Can immediately anchor frontend/full-stack standards across multiple product squads.',
          suggestedQuestions: [
            'How do you handle shared state and authentication propagation across independent micro-frontends?',
            'Walk us through how you optimized First Input Delay (FID) and Interaction to Next Paint (INP) at Zomato scale.'
          ]
        },
        notes: [
          { id: 'n4', author: 'Alex Morgan', date: 'Yesterday at 2:00 PM', text: 'Exceptional architectural depth. Strongly recommended for Staff position.' }
        ]
      }
    },
    {
      job: jobFullStack,
      name: 'Ananya Joshi',
      email: 'ananya.joshi@urbancompany.com',
      status: 'REVIEWING',
      scores: { skills: 93, experience: 92, project: 91, proofOfWork: 90 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Full-Stack Engineer',
        company: 'Urban Company',
        yearsExp: 6.0,
        location: 'Gurugram, HR',
        avatarColor: 'bg-pink-100 text-pink-700',
        initials: 'AJ',
        phone: '+91 99100 82710',
        portfolioUrl: 'https://ananyajoshi.dev',
        githubUrl: 'https://github.com/ananya-joshi',
        linkedinUrl: 'https://linkedin.com/in/ananya-joshi-tech',
        matchedSkills: ['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL', 'TailwindCSS'],
        missingSkills: [],
        bonusSkills: ['GraphQL', 'Redis', 'CI/CD'],
        proofOfWorkDetails: {
          codeRepos: 92,
          liveDeployments: 91,
          problemSolving: 90,
          hackathons: 88,
          verifiedLinks: [
            { label: 'Real-Time Dynamic Scheduling Engine (React + Node.js + WebSockets)', url: 'https://github.com/ananya-joshi/realtime-scheduler', verified: true }
          ],
          hackathonWins: ['Flipkart GRiD 2019 Finalist']
        },
        experienceHistory: [
          { company: 'Urban Company', role: 'Senior Full-Stack Engineer', period: '2021 – Present (3.5 yrs)', highlights: 'Architected real-time partner dispatch and appointment booking UI.' },
          { company: 'Hike Messenger', role: 'Full-Stack Developer', period: '2019 – 2021 (2.5 yrs)', highlights: 'Built social gaming web feeds and chat interfaces.' }
        ],
        education: 'B.Tech in Computer Science, IIT Delhi (2019)',
        aiSummary: {
          whatHappened: 'High-performing full-stack engineer with strong visual precision and backend API craft.',
          why: 'Proven record of delivering real-time responsive products combining complex WebSocket feeds with Node.js.',
          whatItMeans: 'Strong candidate for full-stack squads needing reliable execution speed.',
          suggestedQuestions: ['How do you manage connection pooling and failovers when scaling WebSocket microservices in Node.js?']
        },
        notes: []
      }
    },
    {
      job: jobFullStack,
      name: 'Meera Nair',
      email: 'meera.nair@freshworks.com',
      status: 'SHORTLISTED',
      scores: { skills: 90, experience: 89, project: 88, proofOfWork: 87 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Product Engineer',
        company: 'Freshworks',
        yearsExp: 6.5,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-emerald-100 text-emerald-700',
        initials: 'MN',
        phone: '+91 94960 19283',
        portfolioUrl: 'https://meeranair.io',
        githubUrl: 'https://github.com/meera-nair',
        linkedinUrl: 'https://linkedin.com/in/meera-nair-swe',
        matchedSkills: ['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL'],
        missingSkills: [],
        bonusSkills: ['GraphQL', 'CI/CD', 'TailwindCSS'],
        proofOfWorkDetails: {
          codeRepos: 88,
          liveDeployments: 89,
          problemSolving: 86,
          hackathons: 84,
          verifiedLinks: [
            { label: 'Freshdesk Conversational AI React SDK (Live Production)', url: 'https://developers.freshdesk.com/conversational-sdk', verified: true }
          ],
          hackathonWins: ['Freshworks Internal Innovation Cup Winner (2022)']
        },
        experienceHistory: [
          { company: 'Freshworks', role: 'Senior Product Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Built multi-channel CRM inbox supporting 45k enterprise customers.' },
          { company: 'ThoughtWorks', role: 'Consultant Developer', period: '2019 – 2021 (2.7 yrs)', highlights: 'Coached engineering teams on clean architecture and automated test pyramids.' }
        ],
        education: 'B.Tech in Computer Science, NIT Calicut (2019)',
        aiSummary: {
          whatHappened: 'Deep enterprise SaaS full-stack engineering pedigree with strong automated testing discipline.',
          why: 'ThoughtWorks consulting background blended with hyper-scale Freshworks SaaS execution.',
          whatItMeans: 'High reliability engineer who will boost code review rigor and team engineering culture.',
          suggestedQuestions: ['Explain how you structure contract testing between frontend React apps and backend Node.js APIs.']
        },
        notes: []
      }
    },
    {
      job: jobFullStack,
      name: 'Vikram Malhotra',
      email: 'vikram.malhotra@blinkit.com',
      status: 'APPLIED',
      scores: { skills: 86, experience: 86, project: 87, proofOfWork: 84 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Software Engineer',
        company: 'Blinkit',
        yearsExp: 5.2,
        location: 'Gurugram, HR',
        avatarColor: 'bg-blue-100 text-blue-700',
        initials: 'VM',
        phone: '+91 98712 30192',
        portfolioUrl: 'https://vikramm.tech',
        githubUrl: 'https://github.com/vikram-malhotra',
        linkedinUrl: 'https://linkedin.com/in/vikram-malhotra-dev',
        matchedSkills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'TailwindCSS'],
        missingSkills: ['Next.js'],
        bonusSkills: ['Redis', 'Micro-frontends'],
        proofOfWorkDetails: {
          codeRepos: 85,
          liveDeployments: 86,
          problemSolving: 88,
          hackathons: 78,
          verifiedLinks: [
            { label: 'E-Commerce Instant Checkout Component with Optimistic UI', url: 'https://github.com/vikram-malhotra/optimistic-checkout', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Blinkit', role: 'Senior Software Engineer', period: '2022 – Present (2.8 yrs)', highlights: 'Optimized instant cart checkout hydration reducing bounce rate by 18%.' },
          { company: 'Snapdeal', role: 'Software Engineer', period: '2020 – 2022 (2.4 yrs)', highlights: 'Developed seller analytics portal in React and Express.' }
        ],
        education: 'B.Tech in Computer Science, NSUT Delhi (2020)',
        aiSummary: {
          whatHappened: 'Strong e-commerce and high-traffic consumer web engineering background.',
          why: 'Experienced in real-time cart state synchronization and optimistic UI updates.',
          whatItMeans: 'Great fit for transactional product surfaces.',
          suggestedQuestions: ['How do you roll back optimistic UI updates when an API request fails halfway through checkout?']
        },
        notes: []
      }
    },
    {
      job: jobFullStack,
      name: 'Divya Patel',
      email: 'divya.patel@paytm.com',
      status: 'APPLIED',
      scores: { skills: 78, experience: 75, project: 79, proofOfWork: 72 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Software Engineer (Web)',
        company: 'Paytm',
        yearsExp: 4.2,
        location: 'Noida, UP',
        avatarColor: 'bg-purple-100 text-purple-700',
        initials: 'DP',
        phone: '+91 97234 19283',
        portfolioUrl: 'https://divyapatel.dev',
        githubUrl: 'https://github.com/divyapatel-tech',
        linkedinUrl: 'https://linkedin.com/in/divya-patel-web',
        matchedSkills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'TailwindCSS'],
        missingSkills: ['Next.js'],
        bonusSkills: ['Redis'],
        proofOfWorkDetails: {
          codeRepos: 75,
          liveDeployments: 76,
          problemSolving: 78,
          hackathons: 70,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Paytm', role: 'Software Engineer', period: '2021 – Present (3.5 yrs)', highlights: 'Built merchant payment settlement dashboard and analytics.' }
        ],
        education: 'B.Tech in ICT, DA-IICT (2021)',
        aiSummary: {
          whatHappened: 'Solid mid-level developer with strong core React and Node.js competence.',
          why: 'Has maintained large-scale fintech dashboards; slightly below threshold on architectural leadership for Staff level.',
          whatItMeans: 'Potential fit for Senior rather than Staff level.',
          suggestedQuestions: ['What are the key considerations when migrating a legacy Create React App project to Next.js?']
        },
        notes: []
      }
    },
    {
      job: jobFullStack,
      name: 'Sachin Kulkarni',
      email: 'sachin.kulkarni@wipro.com',
      status: 'REJECTED',
      scores: { skills: 46, experience: 45, project: 48, proofOfWork: 42 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Does not meet minimum 5 years experience requirement for Staff role (2.2 yrs vs 5 yrs required)',
        'Missing core modern tech stack: Enterprise TypeScript, Next.js, and high-concurrency Node.js architecture'
      ],
      parsed: {
        role: 'Project Engineer',
        company: 'Wipro Technologies',
        yearsExp: 2.2,
        location: 'Pune, MH',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'SK',
        phone: '+91 98220 18293',
        portfolioUrl: null,
        githubUrl: 'https://github.com/sachin-kulkarni-dev',
        linkedinUrl: 'https://linkedin.com/in/sachin-kulkarni-wipro',
        matchedSkills: ['TailwindCSS'],
        missingSkills: ['React', 'TypeScript', 'Node.js', 'Next.js', 'PostgreSQL'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 42,
          liveDeployments: 40,
          problemSolving: 48,
          hackathons: 35,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Wipro Technologies', role: 'Project Engineer', period: '2023 – Present (2.2 yrs)', highlights: 'Worked on maintenance of client web portals using legacy JavaScript and HTML/CSS.' }
        ],
        education: 'B.E. in Computer Engineering, Pune University (2023)',
        aiSummary: {
          whatHappened: 'Knocked out due to insufficient years of experience and lack of advanced React/TypeScript stack exposure.',
          why: 'Candidate has 2.2 years of junior maintenance experience compared to the 5-9 year requirement for a Staff role.',
          whatItMeans: 'Unsuitable for Staff level requisition.',
          suggestedQuestions: []
        },
        notes: []
      }
    },

    // --- JOB 3: Lead Generative AI & Machine Learning Engineer ---
    {
      job: jobGenAI,
      name: 'Dr. Siddharth Sen',
      email: 'siddharth.sen@iisc.ac.in',
      status: 'SHORTLISTED',
      scores: { skills: 98, experience: 97, project: 98, proofOfWork: 96 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Applied Scientist',
        company: 'Microsoft Research India',
        yearsExp: 6.5,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-violet-100 text-violet-700',
        initials: 'SS',
        phone: '+91 98451 90283',
        portfolioUrl: 'https://siddharthsen.ai',
        githubUrl: 'https://github.com/siddharth-sen',
        linkedinUrl: 'https://linkedin.com/in/dr-siddharth-sen-ai',
        matchedSkills: ['Python', 'PyTorch', 'LangChain', 'Vector Databases', 'LLM Fine-tuning', 'FastAPI'],
        missingSkills: [],
        bonusSkills: ['vLLM', 'Triton Inference Server', 'HuggingFace', 'RAG Architecture', 'Docker'],
        proofOfWorkDetails: {
          codeRepos: 98,
          liveDeployments: 96,
          problemSolving: 98,
          hackathons: 92,
          verifiedLinks: [
            { label: 'FastLLM: Low-Bit Quantized Inference Engine (1,400 GitHub Stars)', url: 'https://github.com/siddharth-sen/fast-llm-quant', verified: true },
            { label: 'NeurIPS 2023 Co-Authored Paper on Speculative Decoding in SLMs', url: 'https://neurips.cc/virtual/2023/poster/72910', verified: true },
            { label: 'HuggingFace Model Hub: Fine-tuned Indic-LLaMA with 80k Downloads', url: 'https://huggingface.co/siddharth-sen/indic-llama', verified: true }
          ],
          hackathonWins: ['NeurIPS AI Efficiency Challenge 2nd Place (2023)']
        },
        experienceHistory: [
          { company: 'Microsoft Research India', role: 'Senior Applied Scientist', period: '2021 – Present (3.8 yrs)', highlights: 'Led research on efficient transformer architectures and sub-100ms multi-turn agentic planning.' },
          { company: 'Wadhwani AI', role: 'Machine Learning Researcher', period: '2019 – 2021 (2.7 yrs)', highlights: 'Built lightweight edge computer vision models for agricultural monitoring.' }
        ],
        education: 'PhD in Artificial Intelligence, IISc Bangalore (2019)',
        aiSummary: {
          whatHappened: 'World-class AI researcher and practitioner with verifiable open-source LLM acceleration repositories and Tier-1 publications.',
          why: 'Has authored open-source quantization engines with 1.4k stars and deployed production LLMs serving thousands of users.',
          whatItMeans: 'Unquestionable domain authority capable of setting the technical roadmap for AI engineering.',
          suggestedQuestions: [
            'How do you mathematically optimize KV-cache allocation during continuous batching in vLLM?',
            'What strategies do you employ to prevent hallucination cascades in autonomous multi-agent loops?'
          ]
        },
        notes: [
          { id: 'n5', author: 'Alex Morgan', date: 'Yesterday at 5:00 PM', text: 'Top candidate across entire pipeline. Very keen on leading generative AI architecture.' }
        ]
      }
    },
    {
      job: jobGenAI,
      name: 'Sneha Mukherjee',
      email: 'sneha.mukherjee@flipkart.com',
      status: 'REVIEWING',
      scores: { skills: 94, experience: 92, project: 93, proofOfWork: 91 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Lead Data Scientist (NLP / GenAI)',
        company: 'Flipkart',
        yearsExp: 5.2,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-emerald-100 text-emerald-700',
        initials: 'SM',
        phone: '+91 99012 83910',
        portfolioUrl: 'https://snehamukherjee.dev',
        githubUrl: 'https://github.com/sneha-mukherjee',
        linkedinUrl: 'https://linkedin.com/in/sneha-mukherjee-ds',
        matchedSkills: ['Python', 'PyTorch', 'LangChain', 'Vector Databases', 'LLM Fine-tuning', 'FastAPI'],
        missingSkills: [],
        bonusSkills: ['HuggingFace', 'RAG Architecture', 'Docker'],
        proofOfWorkDetails: {
          codeRepos: 92,
          liveDeployments: 94,
          problemSolving: 90,
          hackathons: 88,
          verifiedLinks: [
            { label: 'Flipkart Tech Blog: Multilingual Conversational Search with LLaMA', url: 'https://tech.flipkart.com/conversational-search-genai', verified: true },
            { label: 'Enterprise RAG Benchmark Suite on GitHub (450 Stars)', url: 'https://github.com/sneha-mukherjee/rag-eval-suite', verified: true }
          ],
          hackathonWins: ['Flipkart Slash 2023 Hackathon Winner']
        },
        experienceHistory: [
          { company: 'Flipkart', role: 'Lead Data Scientist', period: '2022 – Present (2.8 yrs)', highlights: 'Engineered conversational product assistant handling 40M product queries per day.' },
          { company: 'Myntra', role: 'Senior ML Engineer', period: '2020 – 2022 (2.4 yrs)', highlights: 'Built visual search and fashion trend embedding clustering models.' }
        ],
        education: 'M.Tech in Computer Science, IIT Kharagpur (2020)',
        aiSummary: {
          whatHappened: 'Proven enterprise deployment track record in high-traffic conversational generative AI.',
          why: 'Shipped production RAG and fine-tuned models at Flipkart e-commerce scale.',
          whatItMeans: 'High impact engineering leader who bridges ML research with consumer-grade latency SLAs.',
          suggestedQuestions: ['How do you benchmark and suppress retrieval hallucinations in product catalog RAG workflows?']
        },
        notes: []
      }
    },
    {
      job: jobGenAI,
      name: 'Abhinav Sharma',
      email: 'abhinav.sharma@ola.in',
      status: 'SHORTLISTED',
      scores: { skills: 89, experience: 86, project: 88, proofOfWork: 85 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior AI Engineer',
        company: 'Krutrim / Ola Electric',
        yearsExp: 4.5,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-cyan-100 text-cyan-800',
        initials: 'AS',
        phone: '+91 97112 09182',
        portfolioUrl: 'https://abhinavsharma.ai',
        githubUrl: 'https://github.com/abhinav-sharma-ai',
        linkedinUrl: 'https://linkedin.com/in/abhinav-sharma-krutrim',
        matchedSkills: ['Python', 'PyTorch', 'LangChain', 'Vector Databases', 'FastAPI'],
        missingSkills: [],
        bonusSkills: ['Docker', 'LLM Fine-tuning', 'HuggingFace'],
        proofOfWorkDetails: {
          codeRepos: 88,
          liveDeployments: 86,
          problemSolving: 85,
          hackathons: 82,
          verifiedLinks: [
            { label: 'Indic Tokenizer & Byte-Pair Encoding Benchmark', url: 'https://github.com/abhinav-sharma-ai/indic-tokenizer', verified: true }
          ],
          hackathonWins: ['IIITB Open Innovation Hackathon 2021 Winner']
        },
        experienceHistory: [
          { company: 'Krutrim AI', role: 'Senior AI Engineer', period: '2023 – Present (1.8 yrs)', highlights: 'Pre-trained and instruction fine-tuned Indian language LLMs.' },
          { company: 'Sarvam AI', role: 'ML Engineer', period: '2021 – 2023 (2.7 yrs)', highlights: 'Worked on multilingual speech-to-text acoustic models.' }
        ],
        education: 'M.Tech in AI, IIIT Bangalore (2021)',
        aiSummary: {
          whatHappened: 'Specialized in Indian language modeling and generative AI inference architectures.',
          why: 'Hands-on experience in tokenization and domain-specific pre-training.',
          whatItMeans: 'Strong technical fit for localized AI agents and conversational interfaces.',
          suggestedQuestions: ['What are the unique token efficiency challenges when adapting English-centric LLMs to Indian languages?']
        },
        notes: []
      }
    },
    {
      job: jobGenAI,
      name: 'Kavita Chawla',
      email: 'kavita.chawla@inmobi.com',
      status: 'REVIEWING',
      scores: { skills: 91, experience: 90, project: 89, proofOfWork: 88 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior ML Engineer',
        company: 'InMobi',
        yearsExp: 5.8,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-amber-100 text-amber-800',
        initials: 'KC',
        phone: '+91 98860 19283',
        portfolioUrl: 'https://kavitachawla.dev',
        githubUrl: 'https://github.com/kavita-chawla',
        linkedinUrl: 'https://linkedin.com/in/kavita-chawla-ml',
        matchedSkills: ['Python', 'PyTorch', 'Vector Databases', 'FastAPI', 'LangChain'],
        missingSkills: [],
        bonusSkills: ['Triton Inference Server', 'Docker', 'RAG Architecture'],
        proofOfWorkDetails: {
          codeRepos: 89,
          liveDeployments: 90,
          problemSolving: 88,
          hackathons: 85,
          verifiedLinks: [
            { label: 'Real-Time Diffusion Serving on Triton Inference Server', url: 'https://github.com/kavita-chawla/diffusion-triton-pipeline', verified: true }
          ],
          hackathonWins: ['InMobi AI Ideathon Winner (2023)']
        },
        experienceHistory: [
          { company: 'InMobi', role: 'Senior ML Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Architected real-time ad generation pipeline leveraging Stable Diffusion and LoRA.' },
          { company: 'Mu Sigma', role: 'Data Scientist', period: '2019 – 2021 (2.0 yrs)', highlights: 'Built predictive attribution and uplift modeling engines.' }
        ],
        education: 'B.Tech in Computer Science, IIT Roorkee (2019)',
        aiSummary: {
          whatHappened: 'Strong production ML serving credentials with focus on sub-50ms inference latency.',
          why: 'Deep knowledge of Triton, GPU memory management, and model quantization.',
          whatItMeans: 'Excellent hire for deploying high-throughput, cost-efficient generative AI services.',
          suggestedQuestions: ['How do you manage GPU memory fragmentation when dynamically serving multiple LoRA adapters?']
        },
        notes: []
      }
    },
    {
      job: jobGenAI,
      name: 'Deepak Iyer',
      email: 'deepak.iyer@fractal.ai',
      status: 'APPLIED',
      scores: { skills: 76, experience: 74, project: 78, proofOfWork: 72 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'AI Consultant',
        company: 'Fractal Analytics',
        yearsExp: 3.8,
        location: 'Mumbai, MH',
        avatarColor: 'bg-blue-100 text-blue-700',
        initials: 'DI',
        phone: '+91 98201 92837',
        portfolioUrl: 'https://deepakiyer.me',
        githubUrl: 'https://github.com/deepak-iyer',
        linkedinUrl: 'https://linkedin.com/in/deepak-iyer-ai',
        matchedSkills: ['Python', 'LangChain', 'FastAPI', 'Vector Databases'],
        missingSkills: ['PyTorch', 'LLM Fine-tuning'],
        bonusSkills: ['Docker'],
        proofOfWorkDetails: {
          codeRepos: 74,
          liveDeployments: 76,
          problemSolving: 78,
          hackathons: 68,
          verifiedLinks: [
            { label: 'Enterprise Document Q&A Bot with LangChain and Pinecone', url: 'https://github.com/deepak-iyer/doc-rag-bot', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Fractal Analytics', role: 'AI Consultant', period: '2021 – Present (3.8 yrs)', highlights: 'Implemented RAG pipelines for Fortune 500 healthcare clients.' }
        ],
        education: 'B.E. in Computer Science, BITS Goa (2021)',
        aiSummary: {
          whatHappened: 'Good application-layer RAG engineer; lacks deep low-level PyTorch training and fine-tuning background.',
          why: 'Primarily utilizes API-based wrappers (OpenAI/Anthropic + LangChain) rather than training custom models.',
          whatItMeans: 'Better suited for AI application integration rather than ML core modeling.',
          suggestedQuestions: ['What are the failure modes of naive top-k vector cosine similarity retrieval in technical documents?']
        },
        notes: []
      }
    },
    {
      job: jobGenAI,
      name: 'Akash Verma',
      email: 'akash.verma@gmail.com',
      status: 'REJECTED',
      scores: { skills: 44, experience: 40, project: 46, proofOfWork: 42 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Does not meet minimum 4 years experience requirement (1.5 yrs vs 4 yrs min)',
        'Missing hands-on PyTorch, custom model fine-tuning, and high-throughput production serving experience'
      ],
      parsed: {
        role: 'Freelance AI Developer',
        company: 'Self-employed / Upwork',
        yearsExp: 1.5,
        location: 'Noida, UP',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'AV',
        phone: '+91 99112 83921',
        portfolioUrl: null,
        githubUrl: 'https://github.com/akash-verma-dev',
        linkedinUrl: 'https://linkedin.com/in/akash-verma-freelance',
        matchedSkills: ['Python', 'FastAPI'],
        missingSkills: ['PyTorch', 'LangChain', 'Vector Databases', 'LLM Fine-tuning'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 45,
          liveDeployments: 40,
          problemSolving: 50,
          hackathons: 35,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Upwork', role: 'AI Developer', period: '2024 – Present (1.5 yrs)', highlights: 'Built basic Streamlit prototypes calling OpenAI API.' }
        ],
        education: 'B.Tech in Computer Science, Amity University (2024)',
        aiSummary: {
          whatHappened: 'Knocked out due to junior experience level and absence of fundamental PyTorch and model training capabilities.',
          why: 'Candidate has 1.5 years of freelance scripting experience using prompt APIs without core ML depth.',
          whatItMeans: 'Unsuitable for Lead level machine learning role.',
          suggestedQuestions: []
        },
        notes: []
      }
    },

    // --- JOB 4: Staff DevOps & Cloud Platform Engineer (AWS & K8s) ---
    {
      job: jobDevOps,
      name: 'Nikhil Kulkarni',
      email: 'nikhil.kulkarni@cred.club',
      status: 'SHORTLISTED',
      scores: { skills: 97, experience: 96, project: 95, proofOfWork: 93 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Staff Infrastructure Engineer',
        company: 'CRED',
        yearsExp: 8.2,
        location: 'Pune, MH',
        avatarColor: 'bg-teal-100 text-teal-800',
        initials: 'NK',
        phone: '+91 98230 48192',
        portfolioUrl: 'https://nikhilk.cloud',
        githubUrl: 'https://github.com/nikhil-kulkarni',
        linkedinUrl: 'https://linkedin.com/in/nikhil-kulkarni-infra',
        matchedSkills: ['Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Prometheus & Grafana', 'Helm'],
        missingSkills: [],
        bonusSkills: ['ArgoCD', 'Istio Service Mesh', 'eBPF', 'Python / Bash'],
        proofOfWorkDetails: {
          codeRepos: 95,
          liveDeployments: 96,
          problemSolving: 94,
          hackathons: 88,
          verifiedLinks: [
            { label: 'EKS Zero-Trust Multi-Tenant Platform Terraform Module', url: 'https://github.com/nikhil-kulkarni/terraform-aws-eks-zero-trust', verified: true },
            { label: 'CRED Engineering Blog: Automated Spot Instance Orchestration Saving $450k/yr', url: 'https://blog.cred.club/spot-orchestration-k8s', verified: true }
          ],
          hackathonWins: ['AWS Community Builder of the Year (India 2023)']
        },
        experienceHistory: [
          { company: 'CRED', role: 'Staff Infrastructure Engineer', period: '2021 – Present (4.0 yrs)', highlights: 'Designed multi-AZ EKS cluster topology supporting 800+ microservices.' },
          { company: 'Gojek India', role: 'Lead DevOps Engineer', period: '2017 – 2021 (4.2 yrs)', highlights: 'Spearheaded automated blue-green deployments across 12 product clusters.' }
        ],
        education: 'B.Tech in Computer Science, COEP Pune (2017)',
        aiSummary: {
          whatHappened: 'Distinguished cloud infrastructure and platform engineering leader with elite credentials in AWS/K8s at fintech scale.',
          why: 'Direct architecture of CRED and Gojek multi-region Kubernetes clusters with published cost optimization patterns.',
          whatItMeans: 'Instant platform leader capable of designing world-class developer platforms and reliability SLAs.',
          suggestedQuestions: [
            'How do you manage cross-cluster service mesh mTLS traffic encryption using Istio and Cilium eBPF?',
            'What is your strategy for disaster recovery and stateful volume migration across AWS Availability Zones?'
          ]
        },
        notes: [
          { id: 'n6', author: 'Alex Morgan', date: '2 days ago', text: 'Top tier platform engineer. Discussed Pune hybrid arrangement.' }
        ]
      }
    },
    {
      job: jobDevOps,
      name: 'Pranav Hegde',
      email: 'pranav.hegde@browserstack.com',
      status: 'REVIEWING',
      scores: { skills: 92, experience: 91, project: 90, proofOfWork: 89 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Lead Site Reliability Engineer',
        company: 'BrowserStack',
        yearsExp: 6.8,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-blue-100 text-blue-700',
        initials: 'PH',
        phone: '+91 97421 82910',
        portfolioUrl: 'https://pranavhegde.dev',
        githubUrl: 'https://github.com/pranav-hegde',
        linkedinUrl: 'https://linkedin.com/in/pranav-hegde-sre',
        matchedSkills: ['Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Prometheus & Grafana', 'Helm'],
        missingSkills: [],
        bonusSkills: ['ArgoCD', 'Python / Bash', 'Istio Service Mesh'],
        proofOfWorkDetails: {
          codeRepos: 90,
          liveDeployments: 92,
          problemSolving: 89,
          hackathons: 85,
          verifiedLinks: [
            { label: 'K8s Ephemeral Device Operator (Scales 0 to 4000 Pods in 90s)', url: 'https://github.com/pranav-hegde/k8s-pod-scaler', verified: true }
          ],
          hackathonWins: ['BrowserStack Tech Excellence Award (2023)']
        },
        experienceHistory: [
          { company: 'BrowserStack', role: 'Lead Site Reliability Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Maintained 99.99% uptime across 15,000 real-device and browser virtualization nodes.' },
          { company: 'Akamai Technologies', role: 'Platform Engineer', period: '2018 – 2021 (3.0 yrs)', highlights: 'Managed CDN edge server provisioning and automated kernel patching.' }
        ],
        education: 'B.E. in Computer Science, RVCE Bengaluru (2018)',
        aiSummary: {
          whatHappened: 'High-scale infrastructure specialist with deep expertise in custom Kubernetes operators and extreme elasticity.',
          why: 'Proven experience scaling thousands of concurrent container workloads at BrowserStack.',
          whatItMeans: 'Ideal for teams requiring custom Kubernetes CRDs and rapid elastic scaling infrastructure.',
          suggestedQuestions: ['How do you prevent Kubernetes etcd saturation when thousands of pods are created and destroyed in minutes?']
        },
        notes: []
      }
    },
    {
      job: jobDevOps,
      name: 'Harish Balakrishnan',
      email: 'harish.balakrishnan@zoho.com',
      status: 'SHORTLISTED',
      scores: { skills: 89, experience: 88, project: 87, proofOfWork: 86 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Principal Infrastructure Architect',
        company: 'Zoho Corporation',
        yearsExp: 7.5,
        location: 'Chennai, TN',
        avatarColor: 'bg-indigo-100 text-indigo-700',
        initials: 'HB',
        phone: '+91 94440 28192',
        portfolioUrl: 'https://harishb.net',
        githubUrl: 'https://github.com/harish-balakrishnan',
        linkedinUrl: 'https://linkedin.com/in/harish-balakrishnan-cloud',
        matchedSkills: ['Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Prometheus & Grafana', 'Helm'],
        missingSkills: [],
        bonusSkills: ['Python / Bash', 'ArgoCD'],
        proofOfWorkDetails: {
          codeRepos: 88,
          liveDeployments: 87,
          problemSolving: 88,
          hackathons: 82,
          verifiedLinks: [
            { label: 'KubeCon India 2023 Speaker on Stateful Database Operators on Bare-Metal', url: 'https://kubecon.io/speakers/harish-balakrishnan', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Zoho Corporation', role: 'Principal Infrastructure Architect', period: '2020 – Present (4.8 yrs)', highlights: 'Architected automated bare-metal and hybrid cloud provisioning for Zoho CRM.' },
          { company: 'Verizon India', role: 'DevOps Specialist', period: '2018 – 2020 (2.7 yrs)', highlights: 'Implemented Jenkins CI/CD pipeline automation across 40 telecom services.' }
        ],
        education: 'B.Tech in IT, SSN College of Engineering Chennai (2018)',
        aiSummary: {
          whatHappened: 'Deep systems engineering foundations with expertise in both cloud AWS and on-premise Kubernetes architectures.',
          why: 'Extensive hands-on experience running stateful databases on Kubernetes clusters.',
          whatItMeans: 'Brings immense architectural balance and deep Linux kernel tuning wisdom.',
          suggestedQuestions: ['Explain the trade-offs of running stateful transactional databases on Kubernetes versus managed cloud databases.']
        },
        notes: []
      }
    },
    {
      job: jobDevOps,
      name: 'Shalini Soni',
      email: 'shalini.soni@barclays.com',
      status: 'APPLIED',
      scores: { skills: 85, experience: 84, project: 83, proofOfWork: 80 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior DevOps Engineer',
        company: 'Barclays Global Service Centre',
        yearsExp: 6.5,
        location: 'Pune, MH',
        avatarColor: 'bg-purple-100 text-purple-700',
        initials: 'SS',
        phone: '+91 98221 82910',
        portfolioUrl: 'https://shalinisoni.dev',
        githubUrl: 'https://github.com/shalini-soni',
        linkedinUrl: 'https://linkedin.com/in/shalini-soni-devops',
        matchedSkills: ['Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Prometheus & Grafana'],
        missingSkills: [],
        bonusSkills: ['Helm'],
        proofOfWorkDetails: {
          codeRepos: 82,
          liveDeployments: 84,
          problemSolving: 80,
          hackathons: 75,
          verifiedLinks: [
            { label: 'PCI-DSS Compliant Terraform Security Baseline for AWS', url: 'https://github.com/shalini-soni/terraform-pci-baseline', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Barclays', role: 'Senior DevOps Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Enforced GitOps security automation and automated vulnerability scanning.' },
          { company: 'Infosys', role: 'Cloud Engineer', period: '2019 – 2021 (2.7 yrs)', highlights: 'Migrated monolithic banking applications to AWS containerized ECS.' }
        ],
        education: 'B.E. in IT, PICT Pune (2019)',
        aiSummary: {
          whatHappened: 'Strong enterprise banking compliance and cloud security focus.',
          why: 'Experienced in audit-grade security policies and infrastructure-as-code automation.',
          whatItMeans: 'Great candidate for security-first fintech or regulated cloud environments.',
          suggestedQuestions: ['How do you enforce automated policy-as-code compliance checks in CI/CD pipelines before deployment?']
        },
        notes: []
      }
    },
    {
      job: jobDevOps,
      name: 'Gaurav Mehta',
      email: 'gaurav.mehta@capgemini.com',
      status: 'REJECTED',
      scores: { skills: 50, experience: 48, project: 52, proofOfWork: 46 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Does not meet Staff-level experience requirement (3.0 yrs vs 6.0 yrs required)',
        'Lacks production multi-region Kubernetes cluster architecture and Terraform module development experience'
      ],
      parsed: {
        role: 'Cloud Consultant',
        company: 'Capgemini',
        yearsExp: 3.0,
        location: 'Mumbai, MH',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'GM',
        phone: '+91 98330 19283',
        portfolioUrl: null,
        githubUrl: 'https://github.com/gaurav-mehta-cloud',
        linkedinUrl: 'https://linkedin.com/in/gaurav-mehta-capgemini',
        matchedSkills: ['AWS'],
        missingSkills: ['Kubernetes', 'Terraform', 'CI/CD', 'Prometheus & Grafana', 'Helm'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 48,
          liveDeployments: 50,
          problemSolving: 52,
          hackathons: 40,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Capgemini', role: 'Cloud Consultant', period: '2022 – Present (3.0 yrs)', highlights: 'Provisioned basic EC2 instances and wrote shell scripts for log rotation.' }
        ],
        education: 'B.E. in Computer Engineering, Mumbai University (2022)',
        aiSummary: {
          whatHappened: 'Knocked out due to junior experience level and absence of multi-cluster Kubernetes platform skills.',
          why: 'Candidate has 3 years of basic AWS support experience compared to the 6+ years required for a Staff role.',
          whatItMeans: 'Unsuitable for Staff level requisition.',
          suggestedQuestions: []
        },
        notes: []
      }
    },

    // --- JOB 5: Senior Frontend Engineer (Web Performance & Architecture) ---
    {
      job: jobFrontend,
      name: 'Priyanka Rao',
      email: 'priyanka.rao@swiggy.in',
      status: 'SHORTLISTED',
      scores: { skills: 96, experience: 94, project: 95, proofOfWork: 93 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Frontend Engineer',
        company: 'Swiggy',
        yearsExp: 5.5,
        location: 'Hyderabad, TS',
        avatarColor: 'bg-rose-100 text-rose-700',
        initials: 'PR',
        phone: '+91 97012 38491',
        portfolioUrl: 'https://priyankarao.design',
        githubUrl: 'https://github.com/priyanka-rao-ui',
        linkedinUrl: 'https://linkedin.com/in/priyanka-rao-frontend',
        matchedSkills: ['React', 'TypeScript', 'Web Performance Optimization', 'State Management', 'CSS Architecture'],
        missingSkills: [],
        bonusSkills: ['Next.js SSR', 'Web Vitals', 'Design Systems', 'Testing Library / Jest'],
        proofOfWorkDetails: {
          codeRepos: 95,
          liveDeployments: 94,
          problemSolving: 92,
          hackathons: 90,
          verifiedLinks: [
            { label: 'Web Vitals Profiler React Component (850 GitHub Stars)', url: 'https://github.com/priyanka-rao-ui/vitals-lens', verified: true },
            { label: 'Swiggy Web Performance Overhaul: LCP Reduced from 2.8s to 0.9s', url: 'https://bytes.swiggy.com/lcp-performance-audit', verified: true }
          ],
          hackathonWins: ['JSFoo 2023 Speaker & Community Hackathon Winner']
        },
        experienceHistory: [
          { company: 'Swiggy', role: 'Senior Frontend Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Spearheaded desktop and mobile web speed optimization achieving 98+ Google Lighthouse scores.' },
          { company: 'BookMyShow', role: 'Frontend Engineer', period: '2019 – 2021 (2.2 yrs)', highlights: 'Engineered high-concurrency seat-booking SVG canvas in React.' }
        ],
        education: 'B.Tech in Computer Science, CBIT Hyderabad (2020)',
        aiSummary: {
          whatHappened: 'Exceptional web performance and Core Web Vitals specialist with verified production impact at consumer scale.',
          why: 'Deep mastery of browser rendering engines, paint bottlenecks, dynamic code splitting, and bundle size reduction.',
          whatItMeans: 'Direct capability to transform consumer web conversions and speed metrics.',
          suggestedQuestions: [
            'How do you isolate and debug Interaction to Next Paint (INP) degradations caused by complex React state re-renders?',
            'What strategies do you use for efficient font loading and cumulative layout shift (CLS) prevention?'
          ]
        },
        notes: [
          { id: 'n7', author: 'Alex Morgan', date: 'Yesterday at 1:15 PM', text: 'Stunning portfolio and verified performance benchmarks.' }
        ]
      }
    },
    {
      job: jobFrontend,
      name: 'Manoj Krishna',
      email: 'manoj.krishna@uber.com',
      status: 'REVIEWING',
      scores: { skills: 91, experience: 89, project: 90, proofOfWork: 88 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Software Engineer 2 (Web)',
        company: 'Uber Tech',
        yearsExp: 4.8,
        location: 'Hyderabad, TS',
        avatarColor: 'bg-blue-100 text-blue-700',
        initials: 'MK',
        phone: '+91 99890 28192',
        portfolioUrl: 'https://manojk.dev',
        githubUrl: 'https://github.com/manoj-krishna',
        linkedinUrl: 'https://linkedin.com/in/manoj-krishna-swe',
        matchedSkills: ['React', 'TypeScript', 'Web Performance Optimization', 'State Management', 'CSS Architecture'],
        missingSkills: [],
        bonusSkills: ['Design Systems', 'Next.js SSR', 'Testing Library / Jest'],
        proofOfWorkDetails: {
          codeRepos: 89,
          liveDeployments: 90,
          problemSolving: 90,
          hackathons: 84,
          verifiedLinks: [
            { label: 'Accessible WCAG 2.1 AA UI Component Library in TypeScript', url: 'https://github.com/manoj-krishna/aria-craft', verified: true }
          ],
          hackathonWins: ['Uber Hackathon APAC Finalist (2023)']
        },
        experienceHistory: [
          { company: 'Uber Tech', role: 'Software Engineer 2', period: '2021 – Present (3.5 yrs)', highlights: 'Core contributor to Uber Freight shipper dashboard with rigorous a11y testing.' },
          { company: 'Cyient', role: 'Associate Software Engineer', period: '2020 – 2021 (1.3 yrs)', highlights: 'Built responsive enterprise GIS map visualization interfaces.' }
        ],
        education: 'B.Tech in Computer Science, IIIT Hyderabad (2020)',
        aiSummary: {
          whatHappened: 'High-caliber frontend systems engineer with strong accessibility and design token foundations.',
          why: 'Blends TypeScript rigor with deep DOM accessibility and complex state management.',
          whatItMeans: 'Excellent core member for design system infrastructure or enterprise B2B workflows.',
          suggestedQuestions: ['How do you architect accessible keyboard navigation for complex nested tree grids in React?']
        },
        notes: []
      }
    },
    {
      job: jobFrontend,
      name: 'Shruti Deshpande',
      email: 'shruti.deshpande@groww.in',
      status: 'SHORTLISTED',
      scores: { skills: 88, experience: 86, project: 87, proofOfWork: 84 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Frontend Developer',
        company: 'Groww',
        yearsExp: 4.5,
        location: 'Bengaluru, KA',
        avatarColor: 'bg-emerald-100 text-emerald-700',
        initials: 'SD',
        phone: '+91 98452 91820',
        portfolioUrl: 'https://shrutid.dev',
        githubUrl: 'https://github.com/shruti-deshpande',
        linkedinUrl: 'https://linkedin.com/in/shruti-deshpande-groww',
        matchedSkills: ['React', 'TypeScript', 'Web Performance Optimization', 'State Management'],
        missingSkills: [],
        bonusSkills: ['Web Vitals', 'CSS Architecture', 'Testing Library / Jest'],
        proofOfWorkDetails: {
          codeRepos: 86,
          liveDeployments: 88,
          problemSolving: 85,
          hackathons: 82,
          verifiedLinks: [
            { label: '60fps Financial Candlestick Canvas in React + WebGL', url: 'https://github.com/shruti-deshpande/stock-canvas', verified: true }
          ],
          hackathonWins: ['Groww Fintech Hackathon Winner 2022']
        },
        experienceHistory: [
          { company: 'Groww', role: 'Senior Frontend Developer', period: '2021 – Present (3.5 yrs)', highlights: 'Built real-time stock trading interface handling 100k live WebSocket tick updates.' },
          { company: 'TCS Digital', role: 'Systems Engineer', period: '2020 – 2021 (1.0 yr)', highlights: 'Developed responsive client portals in React.' }
        ],
        education: 'B.Tech in Computer Science, Manipal Institute of Technology (2020)',
        aiSummary: {
          whatHappened: 'High-performance real-time data visualization specialist.',
          why: 'Demonstrated mastery of canvas, WebGL, and memory management during intense streaming data.',
          whatItMeans: 'Great hire for data-heavy, real-time analytics platforms.',
          suggestedQuestions: ['How do you throttle 60fps canvas re-renders when hundreds of state events arrive simultaneously?']
        },
        notes: []
      }
    },
    {
      job: jobFrontend,
      name: 'Sanya Mirza',
      email: 'sanya.mirza@makemytrip.com',
      status: 'APPLIED',
      scores: { skills: 82, experience: 80, project: 81, proofOfWork: 79 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'UI Engineer',
        company: 'MakeMyTrip',
        yearsExp: 4.0,
        location: 'Gurugram, HR',
        avatarColor: 'bg-pink-100 text-pink-700',
        initials: 'SM',
        phone: '+91 98180 29182',
        portfolioUrl: 'https://sanyamirza.io',
        githubUrl: 'https://github.com/sanya-mirza',
        linkedinUrl: 'https://linkedin.com/in/sanya-mirza-ui',
        matchedSkills: ['React', 'TypeScript', 'CSS Architecture', 'State Management'],
        missingSkills: ['Web Performance Optimization'],
        bonusSkills: ['Next.js SSR'],
        proofOfWorkDetails: {
          codeRepos: 80,
          liveDeployments: 82,
          problemSolving: 78,
          hackathons: 74,
          verifiedLinks: [
            { label: 'Progressive Flight Search Filter Component', url: 'https://github.com/sanya-mirza/flight-filter-ui', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'MakeMyTrip', role: 'UI Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Maintained flight listing UI components and responsive booking modals.' }
        ],
        education: 'B.E. in Computer Science, Osmania University (2021)',
        aiSummary: {
          whatHappened: 'Solid travel e-commerce UI engineer with dependable component building skills.',
          why: 'Experienced in fast-moving feature delivery; slightly less emphasis on low-level memory/vitals profiling.',
          whatItMeans: 'Reliable mid-level frontend engineer.',
          suggestedQuestions: ['Explain the difference between useMemo, useCallback, and React.memo and when each is appropriate.']
        },
        notes: []
      }
    },
    {
      job: jobFrontend,
      name: 'Tarun Bhatia',
      email: 'tarun.bhatia@wipro.com',
      status: 'REJECTED',
      scores: { skills: 48, experience: 46, project: 49, proofOfWork: 44 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Does not meet minimum 3 years experience requirement (2.0 yrs vs 3 yrs min)',
        'Lacks production TypeScript, bundle optimization, and Core Web Vitals profiling proficiency'
      ],
      parsed: {
        role: 'Project Engineer',
        company: 'Wipro',
        yearsExp: 2.0,
        location: 'Hyderabad, TS',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'TB',
        phone: '+91 99880 19283',
        portfolioUrl: null,
        githubUrl: 'https://github.com/tarun-bhatia-dev',
        linkedinUrl: 'https://linkedin.com/in/tarun-bhatia-wipro',
        matchedSkills: ['CSS Architecture'],
        missingSkills: ['React', 'TypeScript', 'Web Performance Optimization', 'State Management'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 45,
          liveDeployments: 42,
          problemSolving: 50,
          hackathons: 35,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Wipro', role: 'Project Engineer', period: '2023 – Present (2.0 yrs)', highlights: 'Maintained simple responsive WordPress and basic React landing pages.' }
        ],
        education: 'B.Tech in IT, JNTU Hyderabad (2023)',
        aiSummary: {
          whatHappened: 'Knocked out due to insufficient years of experience and absence of modern TypeScript/performance profiling skillset.',
          why: 'Candidate has 2 years of basic web maintenance experience without modern reactive architecture depth.',
          whatItMeans: 'Unsuitable for Senior Frontend requisition.',
          suggestedQuestions: []
        },
        notes: []
      }
    },

    // --- JOB 6: Data Platform & Streaming Engineer (Kafka & ClickHouse) ---
    {
      job: jobDataPlatform,
      name: 'Varun Chhabra',
      email: 'varun.chhabra@zerodha.com',
      status: 'SHORTLISTED',
      scores: { skills: 98, experience: 96, project: 97, proofOfWork: 95 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Data Infrastructure Engineer',
        company: 'Zerodha',
        yearsExp: 6.2,
        location: 'Remote (Bengaluru)',
        avatarColor: 'bg-purple-100 text-purple-700',
        initials: 'VC',
        phone: '+91 98450 82910',
        portfolioUrl: 'https://varunchhabra.dev',
        githubUrl: 'https://github.com/varun-chhabra',
        linkedinUrl: 'https://linkedin.com/in/varun-chhabra-data',
        matchedSkills: ['Apache Kafka', 'ClickHouse', 'Apache Spark', 'Python', 'SQL', 'Data Warehousing'],
        missingSkills: [],
        bonusSkills: ['Flink', 'dbt', 'Airflow', 'Apache Iceberg'],
        proofOfWorkDetails: {
          codeRepos: 96,
          liveDeployments: 97,
          problemSolving: 96,
          hackathons: 92,
          verifiedLinks: [
            { label: 'ClickHouse High-Throughput Ingestion Engine (120M Ticks/Minute)', url: 'https://github.com/varun-chhabra/clickhouse-tick-stream', verified: true },
            { label: 'Zerodha Tech Blog: Real-time Market Analytics at Zero-Brokerage Scale', url: 'https://zerodha.tech/blog/realtime-market-ticks', verified: true }
          ],
          hackathonWins: ['IIT Bombay Techfest Best Open Source Project (2019)']
        },
        experienceHistory: [
          { company: 'Zerodha', role: 'Senior Data Infrastructure Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Architected trade ticker streaming pipeline ingesting 120M ticks per minute into ClickHouse clusters.' },
          { company: 'Fractal Analytics', role: 'Data Engineer', period: '2019 – 2021 (2.4 yrs)', highlights: 'Built Spark streaming jobs for high-concurrency fraud anomaly detection.' }
        ],
        education: 'B.Tech in Computer Science, IIT Bombay (2019)',
        aiSummary: {
          whatHappened: 'Premier real-time data streaming authority with production experience at India’s largest stockbroker.',
          why: 'Deep ClickHouse columnar storage internals, Kafka partition tuning, and zero-loss streaming guarantees.',
          whatItMeans: 'Can immediately architect ultra-high-throughput streaming pipelines and analytical data lakes.',
          suggestedQuestions: [
            'How do you tune ClickHouse MergeTree partitions and primary keys to avoid too-many-parts errors under 100k inserts/sec?',
            'What deduplication strategies do you implement when ingesting out-of-order financial events from Kafka?'
          ]
        },
        notes: [
          { id: 'n8', author: 'Alex Morgan', date: 'Yesterday at 3:45 PM', text: 'Exceptional candidate. Remote-first mindset with world-class engineering rigor.' }
        ]
      }
    },
    {
      job: jobDataPlatform,
      name: 'Ritu Ganguly',
      email: 'ritu.ganguly@phonepe.com',
      status: 'REVIEWING',
      scores: { skills: 93, experience: 91, project: 92, proofOfWork: 90 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Lead Data Engineer',
        company: 'PhonePe',
        yearsExp: 5.6,
        location: 'Remote (Kolkata)',
        avatarColor: 'bg-emerald-100 text-emerald-700',
        initials: 'RG',
        phone: '+91 98301 92830',
        portfolioUrl: 'https://rituganguly.io',
        githubUrl: 'https://github.com/ritu-ganguly',
        linkedinUrl: 'https://linkedin.com/in/ritu-ganguly-data',
        matchedSkills: ['Apache Kafka', 'ClickHouse', 'Apache Spark', 'Python', 'SQL', 'Data Warehousing'],
        missingSkills: [],
        bonusSkills: ['Airflow', 'Apache Iceberg', 'dbt'],
        proofOfWorkDetails: {
          codeRepos: 91,
          liveDeployments: 92,
          problemSolving: 90,
          hackathons: 88,
          verifiedLinks: [
            { label: 'UPI Settlement Stream Aggregator with Kafka Streams & Iceberg', url: 'https://github.com/ritu-ganguly/upi-stream-aggregator', verified: true }
          ],
          hackathonWins: ['PhonePe Pulse Hackathon Winner (2022)']
        },
        experienceHistory: [
          { company: 'PhonePe', role: 'Lead Data Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Led UPI settlement log aggregation pipeline processing 200M transactions daily.' },
          { company: 'PwC India', role: 'Senior Data Consultant', period: '2019 – 2021 (1.8 yrs)', highlights: 'Constructed enterprise data warehouses and ETL pipelines in AWS Redshift and Spark.' }
        ],
        education: 'B.E. in Computer Science, Jadavpur University Kolkata (2019)',
        aiSummary: {
          whatHappened: 'High-throughput transactional data pipeline architect with deep fintech settlement experience.',
          why: 'Engineered critical data platform pipelines with sub-second analytical query capabilities.',
          whatItMeans: 'High reliability hire for mission-critical event streaming and data lakehouse architectures.',
          suggestedQuestions: ['Explain how you optimize Apache Iceberg commit frequencies during high-throughput Spark streaming writes.']
        },
        notes: []
      }
    },
    {
      job: jobDataPlatform,
      name: 'Bhavna Subramanian',
      email: 'bhavna.subramanian@dream11.com',
      status: 'SHORTLISTED',
      scores: { skills: 90, experience: 88, project: 89, proofOfWork: 87 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Senior Big Data Engineer',
        company: 'Dream11',
        yearsExp: 5.0,
        location: 'Remote (Mumbai)',
        avatarColor: 'bg-indigo-100 text-indigo-700',
        initials: 'BS',
        phone: '+91 98200 19283',
        portfolioUrl: 'https://bhavnas.dev',
        githubUrl: 'https://github.com/bhavna-subramanian',
        linkedinUrl: 'https://linkedin.com/in/bhavna-subramanian-data',
        matchedSkills: ['Apache Kafka', 'ClickHouse', 'Apache Spark', 'Python', 'SQL'],
        missingSkills: [],
        bonusSkills: ['Flink', 'Data Warehousing', 'Airflow'],
        proofOfWorkDetails: {
          codeRepos: 88,
          liveDeployments: 89,
          problemSolving: 88,
          hackathons: 84,
          verifiedLinks: [
            { label: 'Live IPL Leaderboard Flink Stream Processor (10M Users Concurrent)', url: 'https://github.com/bhavna-subramanian/flink-leaderboard', verified: true }
          ],
          hackathonWins: ['Dream11 Fantasy Tech Challenge 1st Runner Up (2023)']
        },
        experienceHistory: [
          { company: 'Dream11', role: 'Senior Big Data Engineer', period: '2021 – Present (3.8 yrs)', highlights: 'Engineered live tournament leaderboard streaming pipeline handling 10M concurrent user updates.' },
          { company: 'LatentView Analytics', role: 'Data Analyst / Engineer', period: '2020 – 2021 (1.2 yrs)', highlights: 'Built batch analytics workflows and executive metrics dashboards.' }
        ],
        education: 'B.Tech in IT, PSG Tech Coimbatore (2020)',
        aiSummary: {
          whatHappened: 'Stateful stream processing specialist with proven record during IPL-scale peak traffic bursts.',
          why: 'Extensive hands-on experience tuning Apache Flink state backends and Kafka consumers under extreme spikes.',
          whatItMeans: 'Great addition for products experiencing unpredictable, massive concurrent user traffic.',
          suggestedQuestions: ['How do you manage RocksDB state backend checkpointing in Apache Flink during 10x traffic surges?']
        },
        notes: []
      }
    },
    {
      job: jobDataPlatform,
      name: 'Aakash Singhal',
      email: 'aakash.singhal@delhivery.com',
      status: 'APPLIED',
      scores: { skills: 84, experience: 82, project: 85, proofOfWork: 81 },
      isKnockedOut: false,
      knockedOutReasons: [],
      parsed: {
        role: 'Data Platform Engineer',
        company: 'Delhivery',
        yearsExp: 4.5,
        location: 'Remote (Gurugram)',
        avatarColor: 'bg-amber-100 text-amber-800',
        initials: 'AS',
        phone: '+91 99110 29381',
        portfolioUrl: 'https://aakashsinghal.io',
        githubUrl: 'https://github.com/aakash-singhal',
        linkedinUrl: 'https://linkedin.com/in/aakash-singhal-data',
        matchedSkills: ['Apache Kafka', 'Apache Spark', 'Python', 'SQL', 'Data Warehousing'],
        missingSkills: ['ClickHouse'],
        bonusSkills: ['Airflow'],
        proofOfWorkDetails: {
          codeRepos: 82,
          liveDeployments: 84,
          problemSolving: 82,
          hackathons: 78,
          verifiedLinks: [
            { label: 'Package Route Telemetry Pipeline with Kafka Streams', url: 'https://github.com/aakash-singhal/logistics-telemetry-stream', verified: true }
          ],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Delhivery', role: 'Data Platform Engineer', period: '2021 – Present (3.5 yrs)', highlights: 'Processed logistics sensor telemetry for 2M packages moving across hubs daily.' }
        ],
        education: 'B.Tech in Computer Science, DTU Delhi (2021)',
        aiSummary: {
          whatHappened: 'Strong logistics and IoT telemetry data pipeline background.',
          why: 'Experienced in resilient Kafka cluster operations; slightly less exposure to ClickHouse columnar database internals.',
          whatItMeans: 'Solid data platform contributor with rapid learning potential on ClickHouse.',
          suggestedQuestions: ['What are the key trade-offs between exactly-once and at-least-once processing semantics in Kafka Streams?']
        },
        notes: []
      }
    },
    {
      job: jobDataPlatform,
      name: 'Hemant Pandey',
      email: 'hemant.pandey@cognizant.com',
      status: 'REJECTED',
      scores: { skills: 47, experience: 45, project: 48, proofOfWork: 43 },
      isKnockedOut: true,
      knockedOutReasons: [
        'Does not meet minimum 4 years requirement (2.5 yrs vs 4 yrs min)',
        'No hands-on experience with production Apache Kafka clusters, ClickHouse, or distributed stream processing'
      ],
      parsed: {
        role: 'Programmer Analyst',
        company: 'Cognizant',
        yearsExp: 2.5,
        location: 'Chennai, TN',
        avatarColor: 'bg-red-100 text-red-700',
        initials: 'HP',
        phone: '+91 94441 82910',
        portfolioUrl: null,
        githubUrl: 'https://github.com/hemant-pandey-dev',
        linkedinUrl: 'https://linkedin.com/in/hemant-pandey-cognizant',
        matchedSkills: ['Python', 'SQL'],
        missingSkills: ['Apache Kafka', 'ClickHouse', 'Apache Spark', 'Data Warehousing'],
        bonusSkills: [],
        proofOfWorkDetails: {
          codeRepos: 46,
          liveDeployments: 44,
          problemSolving: 52,
          hackathons: 35,
          verifiedLinks: [],
          hackathonWins: []
        },
        experienceHistory: [
          { company: 'Cognizant', role: 'Programmer Analyst', period: '2023 – Present (2.5 yrs)', highlights: 'Wrote SQL stored procedures and basic Python ETL batch scripts.' }
        ],
        education: 'B.Tech in Computer Science, SRM University (2023)',
        aiSummary: {
          whatHappened: 'Knocked out due to junior experience and absence of distributed stream processing capabilities.',
          why: 'Candidate has traditional SQL script maintenance experience rather than distributed stream architecture.',
          whatItMeans: 'Unsuitable for streaming data platform engineer role.',
          suggestedQuestions: []
        },
        notes: []
      }
    }
  ];

  console.log(`Seeding ${candidateDefs.length} Indian tech candidates across all 6 roles...`);

  // 5. Create Candidate Users and Applications
  for (const def of candidateDefs) {
    // Create candidate user
    const user = await prisma.user.create({
      data: {
        name: def.name,
        email: def.email,
        password: hashedPassword,
        role: 'JOB_SEEKER',
      },
    });

    // Create application linked to candidate & job
    await prisma.jobApplication.create({
      data: {
        jobId: def.job.id,
        applicantId: user.id,
        status: def.status,
        skillsScore: def.scores.skills,
        experienceScore: def.scores.experience,
        projectScore: def.scores.project,
        proofOfWorkScore: def.scores.proofOfWork,
        isKnockedOut: def.isKnockedOut,
        knockedOutReasons: def.knockedOutReasons,
        parsedInfo: {
          ...def.parsed,
          name: def.name,
          email: def.email,
        },
      },
    });
  }

  console.log(`Successfully seeded ${candidateDefs.length} candidate applications in PostgreSQL.`);
  console.log('--- Database Seeding Complete ---');
  await pool.end();
}

seed().catch((err) => {
  console.error('Fatal seed error:', err);
  pool.end();
});
