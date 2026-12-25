import type { DrawingId } from '../hero/drawings'

type HeroStory = { drawing: DrawingId; label: string; text: string; href: string }

/** What the hero's line draws, in order. Each sentence is a short form of
 *  claims made in full further down, and links to that very entry. */
export const heroStories: HeroStory[] = [
  {
    drawing: 'cat',
    label: 'AI thesis',
    text: 'Ongoing master’s thesis with Optomed Oy: an AI algorithm that checks images of a cat’s retina for eye damage from high blood pressure.',
    href: '#education-msc',
  },
  {
    drawing: 'card',
    label: 'Payment gateway',
    text: 'Built the Google Pay integration end to end at a payment gateway that handles tens of millions of euros a year, and helped cut payment processing time by 11%.',
    href: '#experience-datapulse',
  },
  {
    drawing: 'handshake',
    label: 'Recruitment platform',
    text: 'Joined as the only engineer on a live platform with 3,000+ users, and owned it end to end, from specs to production.',
    href: '#experience-xstryv',
  },
  {
    drawing: 'elephant',
    label: 'Open source',
    text: '11 merged pull requests to Apache AGE, an extension for PostgreSQL (the elephant), working asynchronously with a team across time zones.',
    href: '#experience-bitnine',
  },
]
