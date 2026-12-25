import type { Figure } from '../components/Figures'
import type { DrawingId } from '../hero/drawings'

export type Education = {
  /** its address on the home page: #education-<id> */
  id: string
  degree: string
  school: string
  period: string
  /** the city it was in, drawn in one line above the entry */
  city: { drawing: DrawingId; alt: string }
  /** three for each degree, so the two cards mirror each other */
  stats: Figure[]
  /** the thesis or the final-year project */
  project: { label: string; text: string }
  /** coursework worth naming */
  courses: string[]
  transcript: string
}

export const education: Education[] = [
  {
    id: 'msc',
    degree: 'MSc Computer Science',
    school: 'University of Helsinki',
    period: 'Sep 2025 — May 2027',
    city: { drawing: 'cathedral', alt: 'Helsinki Cathedral, drawn in one line' },
    stats: [
      { value: '4.9 / 5', label: 'Grade' },
      { value: '90 / 90', label: 'Coursework ECTS' },
      { value: '100%', label: 'Merit scholarship' },
    ],
    project: {
      label: 'Master’s thesis with Optomed Oy',
      text: 'An AI algorithm that looks for eye damage from high blood pressure in cats (hypertensive retinopathy), using images of the retina. Ongoing, and funded by an AI Thesis Grant from the Technology Industries of Finland Centennial Foundation.',
    },
    courses: [
      'Distributed Systems',
      'DevOps',
      'Machine Learning',
      'MLOps',
      'Docker',
      'Full-Stack (React, TypeScript, Node)',
      'Data Warehousing & BI',
      'Software Architecture',
    ],
    transcript: 'https://drive.google.com/file/d/1wKcTWc5bp_OL3i7F3ANYalVgW1f-oRul/view?usp=drive_link',
  },
  {
    id: 'bsc',
    degree: 'BSc Computer Science',
    school: 'NUST · Islamabad',
    period: 'Sep 2020 — Jun 2024',
    city: { drawing: 'mosque', alt: 'The Faisal Mosque in Islamabad, drawn in one line' },
    stats: [
      { value: '100%', label: 'Merit scholarship' },
      {
        value: 'VP',
        label: 'Hack Club\u00a0↗',
        href: 'https://drive.google.com/file/d/1m9TwM5f71ssgoHWki6CvfqVYYEVvjyzq/view?usp=drive_link',
      },
      {
        value: 'UN',
        label: 'Millennium Fellow\u00a0↗',
        href: 'https://drive.google.com/drive/u/0/folders/1g2FoR_6SYC1bY6Og4j09LgebYkWnFTrw',
      },
    ],
    project: {
      label: 'Final-year project',
      text: 'A WebXR metaverse classroom with a fine-tuned LLaMA-2 7B model, on Meta Quest 2.',
    },
    courses: [
      'Databases',
      'Distributed Computing',
      'Operating Systems',
      'Computer Networks',
      'OOP',
      'Data Structures & Algorithms',
    ],
    transcript: 'https://drive.google.com/file/d/1JHPBLhS0tAdyOVVjbnvBHtfLHKrYHLy8/view?usp=sharing',
  },
]
