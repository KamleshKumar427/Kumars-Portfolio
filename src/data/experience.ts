// Selected Work: the three roles, from Kamlesh's CV.
export type Experience = {
  /** its address on the home page: #experience-<id> */
  id: string
  /** display index, e.g. "01" */
  n: string
  /** meta lines under the number (dates · employment · place) */
  meta: string[]
  /** mono kicker, e.g. "XSTRYV · Recruitment Platform" */
  kicker: string
  /** job title from CV */
  title: string
  summary: string
  /** "Lead: sentence." The lead (32 characters at most) is set in bold on its own
   *  line. The first four each have a scene, in this order, in src/work/scenes.tsx. */
  points: string[]
  /** labelled figures for this role, shown as chips */
  stats?: { value: string; label: string; href?: string }[]
  tech: string[]
  href?: string
}

/** XSTRYV — shown on the home page AND /startups. One entry, so the two
 *  pages can't drift apart again (they had: "sole engineer, 50+ commits" on one,
 *  different figures on the other). */
export const xstryv: Experience = {
  id: 'xstryv',
  n: '01',
  meta: ['MAR–JUN 2026', 'FULL-TIME', 'ESPOO, FINLAND'],
  kicker: 'XSTRYV · HR-Tech Platform',
  title: 'Full-Stack Developer',
  summary:
    "A startup recruitment platform connecting talent with companies, used by **3,000+** users and **250+** startups. Joined as the only engineer and a core team member, leading the platform’s technical side end-to-end.",
  points: [
    'Multi-user messaging system: Built for companies and talent, with accept and reject inside the chat. Scheduled Inngest background jobs send rate-limited email notifications.',
    'Self-serve applicant workflow: Built so companies can manage hiring on their own, with Excel data export and bulk messaging inside the platform.',
    'Redis caching and error tracking: Set up Upstash Redis and Sentry from scratch, which improved system performance and observability.',
    'Race condition in signup: Traced a bug between two signup paths that left mismatched user IDs across database tables and metadata, found the root cause, and shipped a permanent fix.',
    'Product and hiring: Took part in product and market discussions, shaped decisions, learned the business alongside the code, and hired two developer interns.',
  ],
  stats: [
    { value: '2', label: 'developer interns onboarded' },

    { value: 'Core Team Member', label: 'owned the platform end-to-end' },
  ],
  tech: ['Next.js', 'TypeScript', 'WebSockets', 'Supabase', 'Prisma', 'nginx', 'GitHub Actions', 'Docker Swarm', 'Terraform'],
  href: 'https://xstryv.com/signin',
}

export const experience: Experience[] = [
  xstryv,
  {
    id: 'datapulse',
    n: '02',
    meta: ['JUN 2024–JUL 2025', 'FULL-TIME', 'IRELAND · REMOTE'],
    kicker: 'Datapulse Technologies · Payment Gateway',
    title: 'Full Stack Engineer (Fin-Tech)',
    summary:
      'A legacy payment gateway, 25+ years old, processing tens of millions of euros in 20+ currencies. It meets PCI DSS Level 1, the strictest compliance level for card payments. Worked with teams in Ireland, Cyprus, and Pakistan.',
    points: [
      '11% faster payments: Cut end-to-end processing time by optimizing slow SQL queries and indexes, and making transaction status updates asynchronous.',
      'Google Pay, end to end: Built the integration (APIs, token handling, and webhooks) and worked with Google’s technical team to qualify as an official participating processor.',
      'Database migration to Azure: Moved millions of rows from an in-house MSSQL server to a managed YugabyteDB service, with multi-tenant database isolation.',
      'Direct work with customers: Solved technical issues for gateway customers (webhooks, risk rules, performance) and shipped the fixes to production.',
      'Apple Pay: Helped complete the integration in the core gateway.',
      'REST APIs for mobile: Designed PCI-compliant, JWT-secured APIs for direct mobile integration, which improved data consistency and user experience across platforms.',
    ],
    stats: [
      { value: '11%', label: 'faster payment processing' },
      { value: 'Client-Facing Engineering', label: '' },
      { value: '€10M+', label: 'PROCESSED ANNUALLY' },
    ],
    tech: ['TypeScript', 'React', 'Python', 'Java', 'Spring Boot', 'MSSQL', 'YugabyteDB (database-per-tenant)', 'Azure', 'Docker'],
    href: 'https://pbtgateway.com/',
  },
  {
    id: 'bitnine',
    n: '03',
    meta: ['NOV 2022–NOV 2023', 'PART-TIME', 'SOUTH KOREA · REMOTE'],
    kicker: 'Bitnine Global · Apache AGE',
    title: 'Software Engineer Intern, Open Source',
    summary:
      'Contributed 11 merged pull requests to **Apache AGE**, an open-source graph database extension for PostgreSQL.',
    points: [
      'Load balancing for AGE: Made AGE’s Cypher queries work with Pgpool-II, a load-balancing tool for PostgreSQL.',
      'Query routing in C: Wrote the code that lets Pgpool-II parse each Cypher query, then send reads to replica servers and writes to the main one. Covered by regression tests.',
      'Go backend for a desktop app: Wrote the REST APIs, routing, and sessions that let users connect to an AGE database, run queries, and visualize the results.',
      'AgeDB-Cloud, in the browser: Contributed to a web app for using AGE without installing it, and set up automatic deployment to a DigitalOcean VM with GitHub Actions.',
    ],
    stats: [
      {
        value: '11 PRs',
        label: 'merged into Apache AGE\u00a0↗',
        href: 'https://github.com/apache/age/pulls?q=is:pr+author:KamleshKumar427+is:merged',
      },
      { value: '4.9k', label: 'Apache AGE stars on GitHub ⭐' },
    ],
    tech: ['C', 'Go', 'PostgreSQL', 'Pgpool-II', 'React', 'Node.js', 'MongoDB', 'PM2'],
    href: 'https://github.com/apache/age',
  },
]

/** "Data layer: Designed and shipped…" → { label: 'Data layer', text: 'Designed…' }.
 *  Points without a short leading label come back with no label. */
export function splitPoint(point: string): { label?: string; text: string } {
  const m = point.match(/^([^:.]{2,32}):\s+(.+)$/)
  return m ? { label: m[1], text: m[2] } : { text: point }
}
