/** Title, description and address of each page. The pages set these as you move
 *  between them, and vite.config.ts writes the /startups set into its own HTML
 *  file, so search engines and link previews get the right one. */
export const seo = {
  home: {
    title: 'Kamlesh Kumar — AI Full-Stack Software Engineer · Helsinki',
    description:
      'Kamlesh Kumar is an AI full-stack engineer in Helsinki, Finland — PCI DSS payment systems, a recruitment platform run as its only engineer, and open-source database tooling. MSc Computer Science due May 2027, University of Helsinki. Open to roles where ownership matters.',
    canonical: 'https://kamleshkumar.eu/',
  },
  startups: {
    title: 'Startups — Kamlesh Kumar · Founder-Minded Engineer',
    description:
      'The founder side of Kamlesh Kumar: sole engineer on XSTRYV, a live recruitment platform (3,000+ users and 250+ startups), alum of Helsinki’s Pathways pre-incubator, and Slush volunteer.',
    canonical: 'https://kamleshkumar.eu/startups',
  },
} as const
