export type Honour = {
  title: string
  org: string
  period: string
  /** kicker above the title */
  kind: string
  summary: string
  /** labelled figures shown as chips — the numbers are the point here */
  stats: { value: string; label: string }[]
  points: string[]
  /** proof — same shape as education's links, rendered the same way */
  links?: { label: string; href: string }[]
}

export const netlightAward = {
  title: 'Netlight Consultancy Hackathon Winner',
  brief: 'At the hackathon, we acted as consultants.',
  question:
    'Netlight gave us a case from its client work. How could a Finnish bank verify 3,500 cars pledged as collateral with fewer site visits?',
  description:
    'In our prototype, a risk model sets how many cars to inspect at each dealership. Dealers use a unique link for each selected car to share photos and their live location. An AI vision model checks the evidence.',
  contribution: 'I helped build the prototype and design the risk and cost models.',
  cost: {
    label: 'Annual inspection costs in our model',
    estimate: '€595k to €84k',
    change: '86% lower',
  },
  links: [
    { label: 'Read the LinkedIn post', href: 'https://lnkd.in/p/dNqk3AHj' },
    { label: 'View slides (PDF)', href: '/downloads/Curb-Floor-Check.pdf' },
  ],
}

export const honours: Honour[] = [
  {
    kind: 'Thesis grant',
    title: 'AI Thesis Grant',
    org: 'Technology Industries of Finland Centennial Foundation',
    period: '2026',
    summary:
      'Awarded for a Master’s thesis on deep learning for detecting hypertensive retinopathy in cats from retinal fundus images, carried out as part of Optomed Oy’s veterinary AI project.',
    stats: [
      { value: '€20k', label: 'Grant' },
      { value: '2026', label: 'Awarded' },
      { value: 'Optomed Oy', label: 'Project partner' },
    ],
    points: [],
  },
  {
    kind: 'United Nations',
    title: 'Millennium Fellow, then Campus Director',
    org: 'UN Academic Impact · MCN',
    period: '2023',
    summary:
      'Selected as a Millennium Fellow from 44,000 applicants across 119 nations, then appointed Campus Director — a role given to the top 1% of the cohort.',
    stats: [
      { value: 'Top 9%', label: 'of 44,000 applicants' },
      { value: 'Top 1%', label: 'appointed campus director' },
      { value: '17', label: 'fellows led' },
    ],
    points: [
      'Led 17 fellows across 5 social-impact projects as Campus Director.',
      'Designed and delivered 6 training sessions for the cohort.',
      'Chosen from applicants across 119 nations; 119 campuses were selected worldwide.',
    ],
    links: [
      {
        label: 'Credentials',
        href: 'https://drive.google.com/drive/u/0/folders/1g2FoR_6SYC1bY6Og4j09LgebYkWnFTrw',
      },
    ],
  },
  {
    kind: 'Slush 2025',
    title: 'Founder Days volunteer',
    org: 'Slush · Helsinki',
    period: '2025',
    summary:
      'On-site crew for Founder Days at Slush, Europe’s largest startup event, helping run a gathering of more than 1,500 founders.',
    stats: [
      { value: '1,500+', label: 'founders hosted' },
      { value: "Europe's largest", label: 'startup event' },
    ],
    points: [
      'Supported Founder Days operations and attendee guidance on the ground.',
      'Helped coordinate a 1,500+ founder gathering across the event schedule.',
    ],
  },
]
