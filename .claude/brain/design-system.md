# The design system, as built

What the site looks like in code today. Read this before styling anything, and keep it true: when you add a token or a pattern, add a line here.

## The idea

Sumi-e: ink and water. A sheet of paper over water, ink that blooms as the pointer moves, a vermilion seal. Light mode is near-white "washi" paper with a fine grain and halftone; dark mode is cool "sumi" charcoal. One accent, vermilion (`--seal`). A kanji labels each section. The hero is a live ink-in-water simulation, and mid-page there is a 3D koi pond to feed.

## Where things are

- **Styles:** all in `src/index.css` (about 3,600 lines). Tokens at the top, then one banner comment per area. Find a block by its banner: SHARED ATOMS, NAV, CV MENU, THEME SWITCH, HERO, INK PICKER, SECTION PRIMITIVES, WORK, TESTIMONIALS, LAB, PATH (education and skills), CONTACT + FOOTER, KOI POND, STARTUPS PAGE, IMAGE SLOT, LIGHTBOX, MOTION & TRANSPARENCY PREFERENCES, ABOUT · STATS · RECOGNITION · CERTIFICATIONS.
- **Copy and figures:** `src/data/*.ts`. Components don't hold copy that changes.
- **Motion:** constants in `src/lib/motion.ts`, the reveal wrapper in `src/components/ui/Reveal.tsx`, smooth scroll in `src/providers/SmoothScrollProvider.tsx`.
- **Hero ink:** `src/hero/fluid/` draws the original ink over paper. Visitors can drag ink, choose a swatch and clear the canvas. The flow carries red, yellow and blue pigment proportions through the surface and sinking layers. Overlapping gold and blue strokes turn green. The hero is silent. The opening wave sits beside the name or below the role on narrower layouts. It is live pigment that visitors can mix or erase. Fine brush marks share one soft shadow on the paper.
- **Koi pond:** `src/pond/` draws the school under moving water. Sunlight reaches the granite shelf by day. At night, the water reflects pine branches. Softer reflections over the fish keep their markings clear. Each tail beat sends a small wake across the surface. The fins and spine follow the turn as the school heads for food. The pond starts in the page theme and its switch changes only the pond. The opening still shows the school while the first live frame warms up. The waterline follows the fish and food in 3D. A koi can lift its head clear of the reflections while its tail remains submerged. Small rounded grains are toasted brown by day and pale oat at night. They dip, bob and darken as they soak. A koi slows down and lowers its jaw to take one grain at a time. Uneaten feed slowly sinks. Reduced motion skips idle surfacing and softens the lift during a bite. The first grain to land triggers a ripple and a recorded water droplet. Waves rise with scroll as the navbar fades out. The waves and drops share a quieter master level and the same mute control.
- **Theme:** `src/lib/theme.ts` plus the inline script in `index.html`. `data-theme` sits on `<html>`, is stored in localStorage, and defaults to light.

## Tokens

Use tokens, never raw values. Palette tokens are defined per theme in `:root, [data-theme='light']` and `[data-theme='dark']`, with a copy under `prefers-color-scheme: dark` for the moment before JS runs. A new colour goes into all three.

**Palette** (light / dark)
- The hero ink dock pairs vermilion, soot, ochre, verdigris and lapis on paper with coral, shell white, amber, celadon and soft blue on charcoal. Both docks use the swatches from `inkConfig.ts` for their buttons and their brush.
- The home hero’s corner info button opens a single italic invitation to mix the inks under glass. Moving strokes use 85% of the original brush width. Taps still make a full bloom.
- `--paper` page #fbfcf9 / #141519 · `--paper-2` the sage band #eef3ea / #1b1c20 (also `--alt-fill`, the alternating section colour; halftone dots are at 10% strength since 2026-10-06) · `--paper-3` #f7fbf5 / #0f1013 · `--card` #ffffff / #1d1e23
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

- **Section scaffold:** `<section id="…" className="section">` (add `section--alt` for the tinted band), then `.section-inner`, then `<Reveal>` around a `.section-head` holding `.section-kicker` (kanji and a word, vermilion, 12px uppercase) and `h2.section-title`. An optional `.section-lead` sits beside the title.
- **Marked title:** `h2.section-title.section-title--marked` with `<span class="section-mark" aria-hidden>` holding the kanji: the word at section-title size, the kanji at 0.68em, weight 400, `--seal`, on the same baseline. Used by Experience, Education and Recognition in place of a kicker line plus a tagline title.
- **Role and honour rows:** a left rail and the body. Experience (`.work-row`) has a 190px rail holding the vermilion role number, the dates and the margin figures; Recognition (`.honour`) has a 108px rail with kind and period.
- **Figures (`<Figures>` in `src/components/Figures.tsx`):** the one way to show a number site-wide: the value in ink (never red; red is for role numbers) over a 12px uppercase label, separated by rules, never boxed. Two variants:
  - **Ledger figures** (`variant="ledger"`, the default): a row, one column per figure (up to 4), each under a `--rule` line; value 28px/600. Two columns at 640px and below, with the value at 22px. Used by Education, Recognition and the XSTRYV block on /startups.
  - **Margin figures** (`variant="margin"`): a stacked list in the Experience rail, `--rule` on top and `--hairline-strong` between. Values use 21px/600. Below 900px it becomes a two-up grid above the role's kicker.
- **Portrait (About):** a cut-out colour photo (`profile.portrait`: transparent AVIF with a PNG fallback in `public/images/about/`) in a 340px column, 144px from the text at desktop width, no frame, standing on a `--hairline-strong` baseline and centred vertically against the text. The frame is 1:1.12, taller than the square photo, so the hover lift never clips the hair. The bottom edge is tinted toward `--ink` (darker on light paper, lighter on dark) by `.portrait-tint`, masked to the photo's outline. On hover (hover devices only) the figure lifts 10px and scales to 1.03 from its baseline with a drop shadow in its own shape, over 0.8s with `--ease`; no colour or glow is added. Reduced motion drops the movement. A 64px vermilion 印 seal is stamped on the bottom-left corner (inset to 12px on phones), with a name · city caption under it. The statement beside it hangs from a 96px serif “ in `--seal`; the glance grid below is two columns, its first two rows (what Kamlesh wants next) get the `--rule` line, a seal-coloured label and a 600 value, and "Based in" carries a small Finland flag on a pole (`flag: 'fi'` on the row).
- **Points:** `.work-points > .work-point`, with a ◇ marker.
- **Pills:** `.tag` (outlined, for technologies) and `.chip` (filled, for skills and courses). Both turn vermilion on hover.
- **Proof links:** `.proof-links > a.proof-link`, ending in ↗ (transcripts, certificates).
- **Buttons:** `.btn.btn--seal` (primary, vermilion) and `.btn.btn--ghost`. Pills 44px tall that scale to 0.96 on press.
- **Glass controls:** the ink dock, the nav sheet, the CV menu and the theme switch use `--glass-fill`, `--glass-edge` and `--glass-lift`.
- **Paged grid (`<PagedGrid>`, Certifications):** pages of two by two sit side by side on a track that slides. Below it, one line per page (the current one long and `--seal`, the others short and grey); hovering a line for 140ms, clicking, focusing or swiping brings its page in. No counts, no Prev/Next, nothing on a timer. The track is as tall as its tallest page, so nothing below moves.
- **Project tabs (Lab):** Software · AI/LLM · Writing, Software first. The tabs advance on their own every 5s, with a 2px bar filling inside the active pill; it waits while the section is mostly off screen, while the pointer is over the tabs or the projects, and while the browser tab is hidden. Hovering a tab opens it; a click or a key press stops the auto-advance for good; reduced motion turns it off. The panel keeps the tallest height it has shown so the page below doesn't jump. Order per tab comes from `ranks` in `projects.ts`.
- **Media:** `ImageSlot` (a photo, or a PDF with a poster image for phones) and `Lightbox` for the full view. Project cards take `images: { src, alt, fit? }[]` in `projects.ts`; two or more become a slider (LabSection `useSlideshow`): it steps through every picture while a mouse hovers and returns to the first on leave, plays on its own on touch screens while the card is visible, and stays on the first picture with reduced motion. `fit: 'contain'` keeps a diagram whole. Project pictures live in `public/images/projects/<project>/`.

## Two layers (known debt)

The header of `index.css` says it plainly. The nav, hero, testimonials, contact, footer, and the /startups hero, XSTRYV and Slush blocks use an "Apple-style" layer. Experience, Education, Lab, Pathways, the koi overlay and the lightbox keep the original sumi-e layout. They share tokens, so the page still reads as one, but section heads and title sizes differ between the two (compare `.tm-section .section-title` with `.section-title`). Don't add a third style. When you work on a section, move it toward one shared set of rules, and say so in the reply.

## Motion

- **Rule:** scroll position goes through GSAP ScrollTrigger; interaction and state use CSS transitions or React state. (framer-motion is installed but not imported anywhere.)
- **Reveal:** `<Reveal>` fades content in once as it enters the viewport, the "ink bloom": opacity 0 to 1, y 24px to 0, blur 8px to 0, scale 1.01 to 1, over 1.05s with power3.out. `<Reveal stagger>` cascades its direct children 0.1s apart.
- **Smooth scroll:** Lenis (lerp 0.08) drives ScrollTrigger. In-page anchor links glide, offset by 64px for the fixed nav.
- **Reduced motion:** Lenis off, reveals show at once, a still hero instead of the fluid, no pond pin. Every new animation needs this path too.
- **Koi pond:** pins for half a screen of scroll and releases on the first feed or after 6 seconds. It must never trap the scroll (an earlier bug, fixed in commit f30bdeb). While visible, the pond takes 24 seconds each way between day and night. Low light catches the granite edges at dusk. The circular timer pauses and resumes the cycle. The sun and moon switch eases into a chosen time over 1.2 seconds and holds it until Play. With reduced motion, the cycle starts paused and the switch acts immediately.

## Breakpoints

1080px (the nav collapses into a sheet), 900px (the main mobile layout), 820px, 680px, 640px and 560px. Also `(hover: hover)` and `(hover: none)`, `(pointer: coarse)` for 44px tap targets, `prefers-reduced-motion` and `prefers-reduced-transparency`.

## Quality floor for every change

- Checked in both themes, at phone (390px) and desktop (1440px) width, with `npm run shots`.
- Visible focus (a 2px vermilion outline), everything reachable by keyboard, alt text on images, headings in order.
- No sideways scroll, no text under 12px, contrast of at least 4.5:1.
- Heavy code loaded lazily (`React.lazy`), no layout shift, 60fps.
- `.footer-visits`: the visit count beside the copyright, same 12.5px grey, a middot before it. Rendered only once the number arrives, so the line never holds space for something that may not come.
