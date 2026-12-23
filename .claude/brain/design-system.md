# The design system, as built

What the site looks like in code today. Read this before styling anything, and keep it true: when you add a token or a pattern, add a line here.

## The idea

Sumi-e: ink and water. A sheet of paper over water, ink that blooms as the pointer moves, a vermilion seal. Light mode is near-white "washi" paper with a fine grain and halftone; dark mode is cool "sumi" charcoal. One accent, vermilion (`--seal`). A kanji labels each section. The hero is a live ink-in-water simulation, and mid-page there is a 3D koi pond to feed.

## Where things are

- **Styles:** all in `src/index.css` (about 3,600 lines). Tokens at the top, then one banner comment per area. Find a block by its banner: SHARED ATOMS, NAV, CV MENU, THEME SWITCH, HERO, INK PICKER, SECTION PRIMITIVES, WORK, TESTIMONIALS, LAB, PATH (education and skills), CONTACT + FOOTER, KOI POND, STARTUPS PAGE, IMAGE SLOT, LIGHTBOX, MOTION & TRANSPARENCY PREFERENCES, ABOUT · STATS · RECOGNITION · CERTIFICATIONS.
- **Copy and figures:** `src/data/*.ts`. Components don't hold copy that changes.
- **Motion:** constants in `src/lib/motion.ts`, the reveal wrapper in `src/components/ui/Reveal.tsx`, smooth scroll in `src/providers/SmoothScrollProvider.tsx`.
- **Hero ink:** `src/hero/fluid/` draws the original ink over paper. Visitors can drag ink, choose a swatch and clear the canvas. The flow carries red, yellow and blue pigment proportions through the surface and sinking layers. Overlapping gold and blue strokes turn green. The hero is silent. The opening wave sits beside the name or below the role on narrower layouts. It is live pigment that visitors can mix or erase. Fine brush marks share one soft shadow on the paper.
- **Koi pond:** `src/pond/`, eight koi under moving water. `daylight.ts` holds one full day as keyframes (sun, sky, water, foam, mist, reach), and everything reads its light from there: the bed, the koi, their shadows, the caustics, the reflection. The hour shows in the light, never as a tint: rock and water keep their own colour, only the sun is warm, and `reach` says how much of the pond it still finds between the trees (`throughTrees` in `pondFragment.ts` casts their shadows, which grow longer as the sun sinks). Sunrise is at six and sunset at eighteen, level with the dial's horizon. Change the look of an hour there, then run `node scripts/check-pond-light.mjs`. Dawn has mist, a low sun leaves sparks on the ripples, and night has the pine reflection and nine fireflies. `water/WaterSurface.ts` simulates the ripples and focuses sunlight through them onto the granite (kept faint on purpose: `dapple` in the fragment shader caps it); `water/pondFragment.ts` puts the picture together. Koi swim at their own depths, kick and glide, come up to a still pointer, and turn away from the water under the title so the text stays readable. One lifts its head clear of the surface now and then. Food dips, bobs, darkens and sinks, and a koi takes one grain at a time. `varieties.ts` has the coats and names. The text and controls stay white all day because they sit over deep water. The stills in `public/images/pond/` are `wide-*`/`portrait-*` (the opening frame, shown while the scene loads or without WebGL) and `lake-*` (water without fish, behind the koi in reduced motion). Re-shoot them if the opening light or school changes. `KoiPondSection`, `daylight.ts` and `varieties.ts` load with the page, so they must never import Three.js.
- **Theme:** `src/lib/theme.ts` plus the inline script in `index.html`. `data-theme` sits on `<html>`, is stored in localStorage, and defaults to light.

## Tokens

Use tokens, never raw values. Palette tokens are defined per theme in `:root, [data-theme='light']` and `[data-theme='dark']`, with a copy under `prefers-color-scheme: dark` for the moment before JS runs. A new colour goes into all three.

**Palette** (light / dark)
- The hero ink dock pairs vermilion, soot, ochre, verdigris and lapis on paper with coral, shell white, amber, celadon and soft blue on charcoal. Both docks use the swatches from `inkConfig.ts` for their buttons and their brush.
- The home hero’s corner info button opens a single italic invitation to mix the inks under glass. Moving strokes use 85% of the original brush width. Taps still make a full bloom.
- `--paper` page #fbfcf9 / #141519 · `--paper-2` the sage band #eef3ea / #1b1c20 (also `--alt-fill`, the alternating section colour; halftone dots are at 10% strength since 2026-10-06) · `--paper-3` #f7fbf5 / #0f1013 · `--card` #ffffff / #1c1d22
- `--ink` text #161a17 / #ecebe6 · `--ink2` secondary #566150 / #9b9ca3 · `--line` hairline #dfecd9 / rgba(235,236,240,.12)
- `--seal` vermilion #b23a2e / #e2573f · `--seal-ink` text on the seal
- `--rule` strong ink line over figures and the lead glance rows #161a17 / rgba(236,235,230,.75) · `--hairline-strong` a firmer hairline #d3e3cb / rgba(235,236,240,.14)
- `--alt-fill` tint for alternating sections · `--glass-*` glass controls · `--cert-bg`, `--cert-shadow` certification cards · `--grain`, `--halftone` paper texture (light only)

**Award ribbon.** A full-width tinted band sits between the plain Certifications and Personal projects sections. A brass cup straddles the short notched ribbon. Its finish is muted on the pale background and gold in dark mode. Bold type picks out the consulting role and the projected annual costs. The account and contribution sit side by side on desktop and stack on phones, with both proof links below.

**Semantic aliases** (prefer these in new code): `--bg`, `--bg-2`, `--surface`, `--surface-2`, `--surface-sunken`, `--text`, `--text-2`, `--text-body` (long paragraphs), `--separator`, `--accent`, `--accent-hover`, `--accent-text`, `--accent-wash`.

**Type**
- One family everywhere: `--font-sans`, the system font (SF Pro on Apple devices; Japanese falls back to Hiragino, Yu Gothic or Noto). `--font-serif` and `--font-mono` are aliases of it, left over from an older design.
- Body: 17px, line-height 1.5, letter-spacing -0.011em.
- Reading scale: `--fs-label` 12px (the floor, nothing smaller), `--fs-tag` about 12.5px, `--fs-meta` 13px, `--fs-read` 16px, `--fs-read-lg` 17px. `--track-label` 0.08em for uppercase labels. `--measure` 33em, about 70 characters a line.
- Display sizes: hero name clamp(3rem, 10vw, 6.5rem), weight 700, -0.04em · section title clamp(2rem, 4.4vw, 3.1rem), 700 · role title clamp(1.45rem, 2.9vw, 2.1rem), 600 · contact title clamp(2.1rem, 6vw, 4rem), 700.

**Layout:** `--maxw` 1180px, `--gutter` clamp(20px, 5vw, 64px). Sections have clamp(72px, 11vh, 140px) of padding top and bottom, with a hairline on top.
**Radii:** `--r-sm` 10px, `--r-md` 14px, `--r-lg` 20px, `--r-xl` 28px, `--r-pill` 980px.
**Motion:** `--ease` cubic-bezier(0.22, 1, 0.36, 1), `--t-fast` 180ms, `--t-base` 320ms, `--t-slow` 480ms.
**Shadows:** `--shadow-1`, `--shadow-2`, `--shadow-3`: tight, and green-tinted in light mode.

## Patterns to reuse

- **Section scaffold:** `<section id="…" className="section">` (add `section--alt` for the tinted band), then `.section-inner`, then `<Reveal>` around a `.section-head` holding a marked title. The small `.section-kicker` (kanji and a word, vermilion, 12px uppercase) is only for About and Contact, where a sentence is the headline. An optional `.section-lead` sits beside the title.
- **Marked title:** `h2.section-title.section-title--marked` with `<span class="section-mark" aria-hidden>` holding the kanji: the word at section-title size, the kanji at 0.68em, weight 400, `--seal`, on the same baseline. Used by every section with a plain name: Experience, Education, Skills, Certifications, Projects, Recognition, Testimonials and the pond.
- **Role and honour rows:** a left rail and the body. Experience (`.work-row`) has a 190px rail holding the vermilion role number, the dates and the margin figures; Recognition (`.honour`) has a 108px rail with kind and period.
- **Figures (`<Figures>` in `src/components/Figures.tsx`):** the one way to show a number site-wide: the value in ink (never red; red is for role numbers) over a 12px uppercase label, separated by rules, never boxed. Two variants:
  - **Ledger figures** (`variant="ledger"`, the default): a row, one column per figure (up to 4), each under a `--rule` line; value 28px/600. Two columns at 640px and below, with the value at 22px. Used by Education, Recognition and the XSTRYV block on /startups.
  - **Margin figures** (`variant="margin"`): a stacked list in the Experience rail, `--rule` on top and `--hairline-strong` between. Values use 21px/600. Below 900px it becomes a two-up grid between the role's summary and its points, so company and title are always read first.
- **Portrait (About):** a cut-out colour photo (`profile.portrait`: transparent AVIF with a PNG fallback in `public/images/about/`) in a 340px column, 144px from the text at desktop width, no frame, standing on a `--hairline-strong` baseline and centred vertically against the text. The frame is 1:1.12, taller than the square photo, so the hover lift never clips the hair. The bottom edge is tinted toward `--ink` (darker on light paper, lighter on dark) by `.portrait-tint`, masked to the photo's outline. On hover (hover devices only) the figure lifts 10px and scales to 1.03 from its baseline with a drop shadow in its own shape, over 0.8s with `--ease`; no colour or glow is added. Reduced motion drops the movement. A 64px vermilion 印 seal is stamped on the bottom-left corner (inset to 12px on phones), with a name · city caption under it. The statement beside it hangs from a 96px serif “ in `--seal`; the glance grid below is two columns, its first two rows (what Kamlesh wants next) get the `--rule` line, a seal-coloured label and a 600 value, and "Based in" carries a small Finland flag on a pole (`flag: 'fi'` on the row).
- **Points:** `.work-points > .work-point`, with a ◇ marker.
- **Pills:** `.tag` (outlined, for technologies) and `.chip` (filled, for skills and courses). Both turn vermilion on hover.
- **Proof links:** `.proof-links > a.proof-link`, ending in ↗ (transcripts, certificates).
- **Buttons:** `.btn.btn--seal` (primary, vermilion) and `.btn.btn--ghost`. Pills 44px tall that scale to 0.96 on press.
- **CV in the bar:** `CvMenu` sits beside the theme switch at every width, outside the phone's menu sheet, so a recruiter reaches the CV in one tap.
- **Glass controls:** the ink dock, the nav sheet, the CV menu and the theme switch use `--glass-fill`, `--glass-edge` and `--glass-lift`.
- **Paged grid (`<PagedGrid>`, Certifications):** pages of two by two sit side by side on a track that slides. Below it, one line per page (the current one long and `--seal`, the others short and grey); hovering a line for 140ms, clicking, focusing or swiping brings its page in. No counts, no Prev/Next, nothing on a timer. The track is as tall as its tallest page, so nothing below moves.
- **Project tabs (Lab):** Software · AI/LLM · Writing, Software first. The tabs advance on their own every 5s, with a 2px bar filling inside the active pill; it waits while the section is mostly off screen, while the pointer is over the tabs or the projects, and while the browser tab is hidden. Hovering a tab opens it; a click or a key press stops the auto-advance for good; reduced motion turns it off. The panel keeps the tallest height it has shown so the page below doesn't jump. Order per tab comes from `ranks` in `projects.ts`.
- **Media:** `ImageSlot` (a photo, or a PDF with a poster image for phones) and `Lightbox` for the full view. Project cards take `images: { src, alt, fit? }[]` in `projects.ts`; two or more become a slider (LabSection `useSlideshow`): it steps through every picture while a mouse hovers and returns to the first on leave, plays on its own on touch screens while the card is visible, and stays on the first picture with reduced motion. `fit: 'contain'` keeps a diagram whole. Project pictures live in `public/images/projects/<project>/`.

## Two layers (known debt)

The header of `index.css` says it plainly. The nav, hero, testimonials, contact, footer, and the /startups hero, XSTRYV and Slush blocks use an "Apple-style" layer. Experience, Education, Lab, Pathways, the koi overlay and the lightbox keep the original sumi-e layout. They share tokens, so the page still reads as one, but section heads and title sizes differ between the two (compare `.startup-h2` with `.section-title`). Don't add a third style. When you work on a section, move it toward one shared set of rules, and say so in the reply.

## Motion

- **Rule:** scroll position goes through GSAP ScrollTrigger; interaction and state use CSS transitions or React state.
- **Reveal:** `<Reveal>` fades content in once as it enters the viewport, the "ink bloom": opacity 0 to 1, y 24px to 0, blur 8px to 0, scale 1.01 to 1, over 1.05s with power3.out. `<Reveal stagger>` cascades its direct children 0.1s apart.
- **Ink that writes (`<InkWriting>` in `src/ink/`):** a heading written by up to 9,000 grains of ink. They gather into a vermilion kanji, then unravel into the line from left to right and turn to ink, leaving the `<em>` words red. The pointer stirs them and a tap pushes them out; they swim back. The real text is always in the page; the grains stand in only while they move, then drawing stops. Plain WebGL2, loaded just before it's needed. Used twice: the Contact headline (結) and the missing page (無). Keep it that rare. Without WebGL or with reduced motion the heading is simply there.
- **Theme change (`src/ink/scatter.ts`):** the new theme spreads from the switch as a soft wave (View Transitions, THEME CHANGE in `index.css`). Where it passes, the words and pictures on screen come apart into grains of their own colour, drift outward and swim back, about 1.7 seconds in all. Each word or picture has its own landing time and sharpens during the last quarter second of its grains' way home, so nothing waits for the rest. Positions are read from the page once and each grain's path is worked out in the shader, so nothing is laid out again. The pond stays live water; only words over a full-bleed canvas scatter. Scrolling, resizing or pressing again ends it at once. With reduced motion or no WebGL the colours just change. Hide text through `html.is-scattered`, never by touching single elements.
- **Smooth scroll:** Lenis (lerp 0.08) drives ScrollTrigger. In-page anchor links glide, offset by 64px for the fixed nav. They also put the section in the address bar, so it can be shared, and move keyboard focus there.
- **Reduced motion:** Lenis off, reveals show at once, a still hero instead of the fluid, no pond pin. Every new animation needs this path too.
- **Koi pond:** pins for half a screen of scroll and releases on the first feed or after 6 seconds. It must never trap the scroll (an earlier bug, fixed in commit f30bdeb). A day lasts about 48 seconds and lingers at sunrise and sunset. The dial (`PondDial.tsx`) is a 24-hour clock cut by a horizon: the sun travels over the line from six to eighteen, the moon under it, half-hour marks above and stars below, with the time and the name of the hour (Dawn, Morning, Noon, Afternoon, Sunset, Evening, Night) in the middle. No colours on it: a coloured ring read as a hue picker. The sun or moon is the handle: drag it to set the hour, click to play or pause, or use the arrow keys. To teach that, the sun glides about six hours ahead once the koi have been introduced, and "Drag the sun" with two arrows stays beside it until the visitor turns it or 16 seconds pass. The sun and moon switch takes about ten seconds to reach noon or midnight (`travel` in `daylight.ts`), slowest at sunrise and sunset, and holds it there. A second press on the way turns back smoothly. The koi's wakes are a small simulation that must stay calm when a slow computer drops frames: keep `wakeLimits` in `koiConfig.ts`, and run `node scripts/check-pond-light.mjs` after touching it. The pointer becomes a pinch of food in a ring (`InkCursor` with the `feed-cursor` style) and goes back to normal over the controls. A mouse feeds on press and pours a trail while held; touch feeds on a finished tap so a swipe still scrolls. The opening goes one thing at a time: when the pond first fills the screen the title says "Meet my koi" and every koi shows its name for 4.6 seconds, then it says "Feed my koi", and only then does the sun glide and the dial show its hint (feeding skips ahead). Later, pointing at a koi shows its name. `names.ts` decides which koi is meant from where it appears on screen, not from its place in the water, and keeps the names clear of each other and the text. The line under the title reports who ate first and who had the most. With reduced motion the day starts paused, the water is a still, and the koi drift slowly. If the frame rate drops, the canvas gives up sharpness before smoothness.

## Breakpoints

1080px (the nav collapses into a sheet), 900px (the main mobile layout), 820px, 680px, 640px and 560px. Also `(hover: hover)` and `(hover: none)`, `(pointer: coarse)` for 44px tap targets, `prefers-reduced-motion` and `prefers-reduced-transparency`.

## Quality floor for every change

- Checked in both themes, at phone (390px) and desktop (1440px) width, with `npm run shots`.
- Visible focus (a 2px vermilion outline), everything reachable by keyboard, alt text on images, headings in order.
- No sideways scroll, no text under 12px, contrast of at least 4.5:1.
- Heavy code loaded lazily (`React.lazy`), no layout shift, 60fps.
- `.footer-visits`: the visit count beside the copyright, same 12.5px grey, a middot before it. Rendered only once the number arrives, so the line never holds space for something that may not come.
