import type { ReactNode } from 'react'
import { gsap } from '@/lib/gsap'
import { Bar, Card, Cursor, Database, Dot, Person, Pill, Server, Tick, Window } from './parts'

/** One small scene per point in Experience: what was built, acted out in ink.
 *  The red dot is whatever moves through the system: a payment, a message, a
 *  sign-up, a query. `play` hides what comes later, then adds the moves; its
 *  last frame has to make sense on its own (reduced motion shows only that). */
export type Scene = { art: ReactNode; play: (tl: gsap.core.Timeline) => void }

type TL = gsap.core.Timeline
type Point = [number, number]
const centre = { transformOrigin: '50% 50%' }

/* ── moves ── */
const hide = (what: string) => gsap.set(what, { autoAlpha: 0 })
const show = (tl: TL, what: string, at: number, stagger = 0) => tl.to(what, { autoAlpha: 1, duration: 0.25, stagger }, at)
const fade = (tl: TL, what: string, at: number) => tl.to(what, { autoAlpha: 0, duration: 0.25 }, at)
const press = (tl: TL, what: string, at: number) =>
  tl.to(what, { ...centre, scale: 0.92, duration: 0.11, yoyo: true, repeat: 1 }, at)
function pop(tl: TL, what: string, at: number, stagger = 0) {
  gsap.set(what, { ...centre, autoAlpha: 0, scale: 0.4 })
  tl.to(what, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(2.2)', stagger }, at)
}
/** The path needs pathLength={1}. */
function draw(tl: TL, what: string, at: number, duration: number, stagger = 0) {
  gsap.set(what, { strokeDasharray: '1 2', strokeDashoffset: 1, autoAlpha: 0 })
  tl.set(what, { autoAlpha: 1, stagger }, at)
  tl.to(what, { strokeDashoffset: 0, duration, ease: 'power1.inOut', stagger }, at)
}
/** Along a polyline at an even speed. */
function go(tl: TL, what: string, path: Point[], duration: number, at: number, ease = 'power1.inOut') {
  const steps = path.slice(1).map(([x, y], i) => ({
    x,
    y,
    duration: Math.hypot(x - path[i][0], y - path[i][1]) || 0.01,
    ease: 'none',
  }))
  tl.set(what, { x: path[0][0], y: path[0][1], autoAlpha: 1 }, at)
  tl.to(what, { keyframes: steps, duration, ease }, at)
}

/* ── XSTRYV ── */
const messaging: Scene = {
  art: (
    <>
      <Window h={140} title="Company" />
      <text className="s-b" x="277" y="25" textAnchor="end">Talent</text>
      <Bar name="s-soft m1" x={22} y={42} w={112} h={18} />
      <Bar name="s-fill m2" x={176} y={64} w={102} h={18} />
      <Bar name="s-soft m3" x={22} y={86} w={88} h={18} />
      <Pill name="reject" look="s-box" x={106} y={112} w={72} text="Reject" />
      <Pill name="accept" x={22} y={112} w={76} text="Accept" />
      <Pill name="accepted" x={22} y={112} w={98} text="Accepted" />
      <path className="s-thin" d="M108 180H130M164 180H218" />
      <circle className="s-box" cx="147" cy="180" r="14" />
      <path className="s-ink" d="M147 180v-6" />
      <path className="s-ink hand" d="M147 180v-9" />
      <Card name="mail" x={222} y={164} w={48} h={32} r={5} />
      <path className="s-ink mail" d="M224 168l22 15 22-15" />
      {[0, 1, 2, 3].map((i) => <Dot key={i} name={`dot d${i}`} />)}
      <text className="s-b sum" x="150" y="214" textAnchor="middle">four messages, one email</text>
      <Cursor />
    </>
  ),
  play(tl) {
    hide('.dot, .cursor, .accepted, .sum')
    const slot = [40, 60, 80, 100]
    const from: Point[] = [[78, 51], [227, 73], [66, 95], [60, 126]]
    pop(tl, '.m1', 0.2)
    pop(tl, '.m2', 0.9)
    pop(tl, '.m3', 1.6)
    pop(tl, '.accept', 2.2)
    pop(tl, '.reject', 2.3)
    go(tl, '.cursor', [[250, 170], [64, 128]], 0.7, 2.5)
    press(tl, '.accept', 3.2)
    fade(tl, '.accept, .reject', 3.4)
    show(tl, '.accepted', 3.4)
    fade(tl, '.cursor', 3.7)
    ;[0.5, 1.2, 1.9, 3.6].forEach((at, i) => go(tl, `.d${i}`, [from[i], [slot[i], 180]], 0.5, at))
    tl.to('.hand', { rotation: 360, svgOrigin: '147 180', duration: 0.9, ease: 'none' }, 4.1)
    gsap.set('.mail', { autoAlpha: 0.25 })
    slot.forEach((x, i) => go(tl, `.d${i}`, [[x, 180], [246, 180]], 0.55, 5.07 - i * 0.09))
    tl.to('.dot', { autoAlpha: 0, duration: 0.15 }, 5.6)
    tl.to('.mail', { autoAlpha: 1, duration: 0.2 }, 5.5)
    show(tl, '.sum', 5.6)
  },
}

const rowsY = [50, 73, 96, 119]
const picked = [0, 2, 3]
const applicants: Scene = {
  art: (
    <>
      <Window h={128} title="Applicants" />
      {rowsY.map((y, i) => (
        <g key={y}>
          <circle className={`s-soft${picked.includes(i) ? ' face' : ''}`} cx="32" cy={y} r="8" />
          <Bar x={50} y={y - 4} w={[96, 74, 110, 84][i]} />
          <Card x={254} y={y - 8} w={16} h={16} r={4} />
          {picked.includes(i) ? <Tick name="tick" x={262} y={y} /> : null}
        </g>
      ))}
      <Pill name="export" look="s-box" x={10} y={146} w={134} text="Export to Excel" />
      <Pill name="message" x={156} y={146} w={134} text="Message all" />
      <g className="sheet">
        <Card x={57} y={183} w={40} h={32} r={4} />
        <path className="s-thin" d="M70 184v30" />
      </g>
      {picked.map((_, i) => <Bar key={i} name={`s-fill line l${i}`} x={74} y={189 + i * 8} w={18} h={4} />)}
      <text className="s-b sent" x="223" y="203" textAnchor="middle">all messaged at once</text>
      {picked.map((i) => <Dot key={i} name={`dot d${i}`} r={5} />)}
      <Cursor />
    </>
  ),
  play(tl) {
    hide('.dot, .cursor, .sent')
    tl.set('.cursor', { x: 230, y: 180 }, 0)
    show(tl, '.cursor', 0.1)
    picked.forEach((row, i) => tl.to('.cursor', { x: 262, y: rowsY[row], duration: 0.35 }, 0.3 + i * 0.5))
    pop(tl, '.tick', 0.65, 0.5)
    tl.to('.cursor', { x: 90, y: 162, duration: 0.5 }, 1.9)
    press(tl, '.export', 2.4)
    pop(tl, '.sheet', 2.55)
    picked.forEach((row, i) => {
      gsap.set(`.l${i}`, { x: 0, y: rowsY[row] - 191 - i * 8, autoAlpha: 0 })
      tl.set(`.l${i}`, { autoAlpha: 1 }, 2.7 + i * 0.15)
      tl.to(`.l${i}`, { y: 0, duration: 0.55, ease: 'power2.in' }, 2.7 + i * 0.15)
    })
    tl.to('.cursor', { x: 236, y: 162, duration: 0.5 }, 3.6)
    press(tl, '.message', 4.1)
    picked.forEach((row, i) => go(tl, `.d${row}`, [[223, 160], [32, rowsY[row]]], 0.7, 4.25 + i * 0.12))
    fade(tl, '.cursor', 4.5)
    show(tl, '.sent', 5)
  },
}

const caching: Scene = {
  art: (
    <>
      <path className="s-thin" d="M66 74 118 40M182 40l44 30" />
      <Database x={226} y={48} w={60} h={54} />
      <text x="256" y="121" textAnchor="middle">database</text>
      <Dot />
      <Card x={12} y={58} w={56} h={36} />
      <text className="s-b" x="40" y="76" dominantBaseline="central" textAnchor="middle">App</text>
      <Card x={112} y={16} w={76} h={38} name="redis" />
      <text className="s-b" x="142" y="35" dominantBaseline="central" textAnchor="middle">Redis</text>
      <circle className="s-red kept" cx="173" cy="35" r="5" />
      <text className="first" x="12" y="121">first request: the long way</text>
      <text className="s-b next" x="12" y="121">after that: from memory</text>
      <path className="s-ink pulse" pathLength={1} d="M12 176H92l7-7 8 14 7-7h58l7-26 10 44 8-18h89" />
      <g className="alarm">
        <circle className="s-red" cx="179" cy="142" r="9" />
        <text className="s-on" x="179" y="142" dominantBaseline="central" textAnchor="middle">!</text>
      </g>
      <text className="s-b caught" x="288" y="212" textAnchor="end">error caught by Sentry</text>
    </>
  ),
  play(tl) {
    hide('.dot, .next, .caught')
    const app: Point = [60, 76]
    const redis: Point = [150, 36]
    go(tl, '.dot', [app, redis, [244, 74]], 1.2, 0.3)
    go(tl, '.dot', [[244, 74], redis, app], 1.2, 1.9)
    pop(tl, '.kept', 2.4)
    fade(tl, '.first', 3.1)
    show(tl, '.next', 3.4)
    ;[3.3, 3.8, 4.3].forEach((at) => go(tl, '.dot', [app, [112, 45], app], 0.42, at))
    fade(tl, '.dot', 4.75)
    draw(tl, '.pulse', 4.5, 1.2)
    pop(tl, '.alarm', 5.2)
    show(tl, '.caught', 5.4)
  },
}

const race: Scene = {
  art: (
    <>
      <text x="12" y="46" dominantBaseline="central">sign-up A</text>
      <text x="12" y="126" dominantBaseline="central">sign-up B</text>
      <path className="s-thin old" d="M80 46H196M80 126H196" />
      <path className="s-ink new" pathLength={1} d="M80 46c30 0 24 40 52 40" />
      <path className="s-ink new" pathLength={1} d="M80 126c30 0 24-40 52-40" />
      <path className="s-ink new2" pathLength={1} d="M144 86c28 0 22-40 52-40" />
      <path className="s-ink new2" pathLength={1} d="M144 86c28 0 22 40 52 40" />
      <circle className="s-box gate" cx="138" cy="86" r="8" />
      <text x="196" y="22">table</text>
      <text x="196" y="102">metadata</text>
      <Card x={196} y={29} w={92} h={34} />
      <Card x={196} y={109} w={92} h={34} />
      <text className="s-b id1" x="242" y="46" dominantBaseline="central" textAnchor="middle">user 41</text>
      <text className="s-b id2" x="242" y="126" dominantBaseline="central" textAnchor="middle">user 42</text>
      <text className="s-b id3" x="242" y="126" dominantBaseline="central" textAnchor="middle">user 41</text>
      <text className="s-r big unequal" x="272" y="95" textAnchor="middle">≠</text>
      <Dot name="dot a" />
      <Dot name="dot b" />
      <text className="s-r two" x="150" y="192" textAnchor="middle">one person, two IDs</text>
      <text className="s-b one" x="150" y="192" textAnchor="middle">one person, one ID</text>
    </>
  ),
  play(tl) {
    hide('.dot, .id2, .id3, .two, .one')
    gsap.set('.id1', { autoAlpha: 0 })
    go(tl, '.a', [[80, 46], [196, 46]], 0.9, 0.3, 'power1.in')
    go(tl, '.b', [[80, 126], [196, 126]], 0.75, 0.5, 'power1.in')
    fade(tl, '.dot', 1.2)
    show(tl, '.id1, .id2', 1.25)
    pop(tl, '.unequal', 1.6)
    show(tl, '.two', 1.7)
    fade(tl, '.id1, .id2, .unequal, .two, .old', 2.9)
    draw(tl, '.new', 3, 0.5)
    pop(tl, '.gate', 3.3)
    draw(tl, '.new2', 3.4, 0.5)
    go(tl, '.a', [[80, 46], [104, 54], [116, 76], [138, 86]], 0.6, 4)
    go(tl, '.b', [[80, 126], [104, 118], [116, 96], [138, 86]], 0.6, 4.25)
    go(tl, '.a', [[138, 86], [160, 76], [172, 54], [196, 46]], 0.6, 5)
    go(tl, '.b', [[138, 86], [160, 96], [172, 118], [196, 126]], 0.6, 5)
    fade(tl, '.dot', 5.6)
    show(tl, '.id1, .id3, .one', 5.65)
  },
}

const seats: Point[] = [[42, 90], [104, 80], [166, 90]]
const hiring: Scene = {
  art: (
    <>
      {seats.map(([x, y], i) => (
        <g key={x}>
          <Person x={x} y={y} />
          <g className={`says b${i}`}>
            <Card x={x - 22} y={y - 44} w={44} h={24} r={8} />
            <Bar x={x - 14} y={y - 37} w={28} h={4} />
            <Bar x={x - 14} y={y - 30} w={18} h={4} />
          </g>
        </g>
      ))}
      <ellipse className="s-box" cx="104" cy="122" rx="88" ry="20" />
      <Person name="join" head="s-red" x={74} y={154} />
      <Person name="join" head="s-red" x={134} y={154} />
      <Card x={218} y={36} w={72} h={92} />
      <text className="s-b" x="230" y="55">Plan</text>
      {[70, 90, 110].map((y, i) => (
        <g key={y}>
          <Bar x={230} y={y - 3} w={[30, 24, 28][i]} h={6} />
          <Tick name="step" x={274} y={y} />
        </g>
      ))}
      {seats.map(([x], i) => <Dot key={x} name={`dot d${i}`} r={5} />)}
      <text className="s-b caption" x="104" y="208" textAnchor="middle">two interns join the team</text>
    </>
  ),
  play(tl) {
    hide('.dot, .caption')
    pop(tl, '.says', 0.3, 0.55)
    seats.forEach(([x, y], i) => {
      go(tl, `.d${i}`, [[x, y - 32], [(x + 274) / 2, 18], [274, 70 + i * 20]], 0.8, 1.9 + i * 0.45)
      fade(tl, `.d${i}`, 2.7 + i * 0.45)
    })
    pop(tl, '.step', 2.65, 0.45)
    pop(tl, '.join', 4.1, 0.4)
    show(tl, '.caption', 4.6)
  },
}

/* ── Datapulse ── */
/** Drawn to scale: the second bar is 11% shorter than the first. */
const FULL = 280
const FAST = FULL * 0.89
const REPLY = 52
/* Two savings, drawn equal because how much each one gave isn't known. */
const STATUS = (FULL - FAST) / 2
const Q1 = FULL - REPLY - STATUS
const Q2 = FAST - REPLY
const faster: Scene = {
  art: (
    <>
      <text x="10" y="34">before</text>
      <rect className="s-soft" x="10" y="44" width={Q1} height="28" />
      <rect className="s-redbox" x={10 + Q1} y="45" width={STATUS} height="26" />
      <rect className="s-fill" x={10 + Q1 + STATUS} y="44" width={REPLY} height="28" />
      <text className="s-b" x="20" y="58" dominantBaseline="central">slow SQL</text>
      <text className="s-on" x={290 - REPLY / 2} y="58" dominantBaseline="central" textAnchor="middle">reply</text>
      <text x={10 + Q1 + STATUS / 2} y="91" textAnchor="middle">status update</text>
      <g className="after">
        <text x="10" y="128">after</text>
        <rect className="s-soft q" x="10" y="138" width={Q2} height="28" />
        <text className="s-b slow" x="20" y="152" dominantBaseline="central">slow SQL</text>
        <text className="s-b tuned" x="20" y="152" dominantBaseline="central">tuned SQL + indexes</text>
        <g className="r">
          <rect className="s-fill" x={10 + Q2} y="138" width={REPLY} height="28" />
          <text className="s-on" x={10 + Q2 + REPLY / 2} y="152" dominantBaseline="central" textAnchor="middle">reply</text>
        </g>
        <rect className="s-redbox s" x={10 + Q2} y="181" width={STATUS} height="26" />
      </g>
      <text className="aside" x={Q2} y="194" dominantBaseline="central" textAnchor="end">now in the background</text>
      <path className="s-redline gap" pathLength={1} d={`M${13 + FAST} 152H288M288 146v12`} />
      <text className="s-r big" x="290" y="129" textAnchor="end">11% faster</text>
      <Dot name="dot a" />
      <Dot name="dot b" />
    </>
  ),
  play(tl) {
    hide('.dot, .after, .aside, .big, .tuned')
    show(tl, '.after', 0.5)
    gsap.set('.q', { attr: { width: Q1 } })
    gsap.set('.r', { x: Q1 + STATUS - Q2 })
    gsap.set('.s', { x: Q1 - Q2, y: -42 })
    // First the queries and indexes: the grey bar gets shorter.
    fade(tl, '.slow', 1.1)
    show(tl, '.tuned', 1.3)
    tl.to('.q', { attr: { width: Q2 }, duration: 0.7, ease: 'power2.inOut' }, 1.6)
    tl.to('.r', { x: STATUS, duration: 0.7, ease: 'power2.inOut' }, 1.6)
    tl.to('.s', { x: 0, duration: 0.7, ease: 'power2.inOut' }, 1.6)
    // Then the status update steps out of the way.
    tl.to('.s', { y: 0, duration: 0.6, ease: 'power2.inOut' }, 2.8)
    tl.to('.r', { x: 0, duration: 0.6, ease: 'power2.inOut' }, 3.1)
    show(tl, '.aside', 3.3)
    go(tl, '.a', [[10, 58], [10 + FULL, 58]], 2, 4.1, 'none')
    go(tl, '.b', [[10, 152], [10 + FAST, 152]], 2 * 0.89, 4.1, 'none')
    draw(tl, '.gap', 5.9, 0.25)
    pop(tl, '.big', 5.95)
    fade(tl, '.dot', 6.4)
  },
}

const googlePay: Scene = {
  art: (
    <>
      <clipPath id="work-pay-page"><rect x="11" y="27" width="278" height="122" /></clipPath>
      <path className="s-thin" d="M229 150v26q0 10-10 10H81q-10 0-10-10V150" />
      <Window y={6} h={144} />
      <rect className="s-soft" x="24" y="40" width="44" height="38" rx="6" />
      <Bar x={78} y={46} w={66} />
      <Bar x={78} y={61} w={44} />
      <text x="24" y="98">Total</text>
      <text className="s-b" x="158" y="98" textAnchor="end">€24.00</text>
      <Pill name="buy" x={24} y={108} w={134} h={30} text="Google Pay" />
      <Pill name="paid" x={24} y={108} w={134} h={30} look="s-box" text="Paid" />
      <Tick name="paid" x={118} y={123} />
      <g clipPath="url(#work-pay-page)">
        <g className="sheet">
          <Card x={174} y={32} w={108} h={112} />
          <text className="s-b" x="185" y="51">Google Pay</text>
          <rect className="s-fill" x="185" y="59" width="86" height="25" rx="5" />
          <text className="s-on" x="193" y="76">•••• 1234</text>
          <text x="185" y="101">€24.00</text>
          <Pill name="confirm" look="s-red" x={185} y={109} w={86} h={27} text="Pay" />
        </g>
      </g>
      {[['token', 212], ['gateway', 150], ['webhook', 88]].map(([name, x]) => (
        <g key={name}>
          <circle className={`s-box stop ${name}`} cx={x} cy="186" r="6" />
          <text x={x} y="211" textAnchor="middle">{name}</text>
        </g>
      ))}
      <Dot />
      <Cursor />
    </>
  ),
  play(tl) {
    hide('.dot, .cursor, .paid')
    gsap.set('.sheet', { y: -140 })
    go(tl, '.cursor', [[216, 176], [104, 124]], 0.8, 0.2)
    press(tl, '.buy', 1)
    tl.to('.sheet', { y: 0, duration: 0.65, ease: 'power3.out' }, 1.25)
    tl.to('.cursor', { x: 234, y: 124, duration: 0.7, ease: 'power2.inOut' }, 2)
    press(tl, '.confirm', 2.75)
    fade(tl, '.cursor', 3)
    tl.to('.sheet', { y: -140, duration: 0.5, ease: 'power2.in' }, 3.1)
    go(tl, '.dot', [[229, 122], [229, 180], [212, 186]], 0.6, 2.95)
    press(tl, '.token', 3.55)
    go(tl, '.dot', [[212, 186], [150, 186]], 0.4, 3.8)
    press(tl, '.gateway', 4.2)
    go(tl, '.dot', [[150, 186], [88, 186]], 0.4, 4.5)
    press(tl, '.webhook', 4.9)
    go(tl, '.dot', [[88, 186], [71, 180], [71, 124]], 0.5, 5.05)
    fade(tl, '.dot, .buy', 5.5)
    show(tl, '.paid', 5.55)
  },
}

/** Each row's customer, in the order the old server keeps them. */
const owners = [0, 1, 2, 1, 0, 2]
const looks = ['s-fill', 's-mid', 's-box']
const rowsFrom: Point[] = owners.map((_, i) => [30, 62 + i * 15])
const rowsTo: Point[] = owners.map((o, i) => [198, 29 + o * 52 + (owners.indexOf(o) === i ? 0 : 16)])
const migration: Scene = {
  art: (
    <>
      <Database x={14} y={36} w={84} h={132} />
      <text className="s-b" x="56" y="192" textAnchor="middle">MSSQL</text>
      <path className="s-thin s-dash" d="M106 102h64" />
      <rect className="s-thin s-dash" x="176" y="10" width="114" height="168" rx="12" />
      <text className="s-b" x="290" y="198" textAnchor="end">YugabyteDB on Azure</text>
      {[0, 1, 2].map((o) => (
        <g key={o}>
          <Card x={186} y={20 + o * 52} w={94} h={44} />
          <circle className="s-red live" cx="268" cy={42 + o * 52} r="5" />
        </g>
      ))}
      {rowsTo.map(([x, y], i) => <Bar key={i} name={`${looks[owners[i]]} row row${i}`} x={x} y={y} w={52} h={10} />)}
    </>
  ),
  play(tl) {
    rowsTo.forEach((to, i) => {
      gsap.set(`.row${i}`, { x: rowsFrom[i][0] - to[0], y: rowsFrom[i][1] - to[1] })
      tl.to(`.row${i}`, { x: 0, duration: 0.9, ease: 'power2.inOut' }, 0.5 + i * 0.45)
      tl.to(`.row${i}`, { y: 0, duration: 0.9, ease: 'power3.in' }, 0.5 + i * 0.45)
    })
    pop(tl, '.live', 3.9, 0.15)
  },
}

const support: Scene = {
  art: (
    <>
      <text x="10" y="22">from gateway customers</text>
      {['Webhooks', 'Risk rules', 'Performance'].map((name, i) => {
        const y = 34 + i * 60
        return (
          <g className="ticket" key={name}>
            <Card x={10} y={y} w={280} h={48} r={11} />
            <text className="s-b" x="58" y={y + 24} dominantBaseline="central">{name}</text>
            <text className={`open o${i}`} x="276" y={y + 24} dominantBaseline="central" textAnchor="end">reported</text>
            <text className={`done f${i}`} x="276" y={y + 24} dominantBaseline="central" textAnchor="end">fix is live</text>
            <circle className="s-box" cx="34" cy={y + 24} r="11" />
            <Tick name={`done f${i}`} x={34} y={y + 24} />
            <g className={`open o${i}`}>
              <circle className="s-red" cx="34" cy={y + 24} r="11" />
              <text className="s-on" x="34" y={y + 24} dominantBaseline="central" textAnchor="middle">!</text>
            </g>
          </g>
        )
      })}
    </>
  ),
  play(tl) {
    gsap.set('.ticket', { x: -40, autoAlpha: 0 })
    tl.to('.ticket', { x: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out', stagger: 0.35 }, 0.2)
    ;[0, 1, 2].forEach((i) => {
      fade(tl, `.o${i}`, 1.9 + i * 0.8)
      pop(tl, `.f${i}`, 2 + i * 0.8)
    })
  },
}

const applePay: Scene = {
  art: (
    <>
      <clipPath id="work-phone"><rect x="33" y="13" width="88" height="182" rx="15" /></clipPath>
      <path className="s-ink side" d="M126 62v26" />
      <Card x={32} y={12} w={90} h={184} r={16} />
      <path className="s-ink" d="M69 22h16" />
      <rect className="s-soft" x="46" y="40" width="62" height="46" rx="6" />
      <Bar x={46} y={96} w={50} />
      <g clipPath="url(#work-phone)">
        <g className="sheet">
          <Card x={36} y={114} w={82} h={78} r={12} />
          <text className="s-b" x="77" y="134" textAnchor="middle">Apple Pay</text>
          <circle className="s-thin" cx="77" cy="163" r="15" />
          <g className="ok">
            <circle className="s-fill" cx="77" cy="163" r="15" />
            <path className="s-ink s-inverse" d="M71 163l4.5 5 8-9.5" />
          </g>
        </g>
      </g>
      <path className="s-thin" d="M128 163H176" />
      <Card x={176} y={42} w={114} h={146} r={11} />
      <text className="s-b" x="190" y="64">Gateway</text>
      <path className="s-thin" d="M177 76h112" />
      {['Cards', 'Google Pay', 'Apple Pay'].map((name, i) => (
        <text className={name === 'Apple Pay' ? 's-b last' : ''} key={name} x="190" y={103 + i * 32}>{name}</text>
      ))}
      <Tick x={274} y={99} />
      <Tick x={274} y={131} />
      <circle className="s-thin s-dash" cx="274" cy="163" r="9" />
      <g className="slot">
        <circle className="s-red" cx="274" cy="163" r="9" />
        <path className="s-ink s-inverse" d="M269.5 163l3.5 3.5 6-7" />
      </g>
      <Dot />
    </>
  ),
  play(tl) {
    hide('.dot')
    gsap.set('.sheet', { y: 92 })
    ;[0.4, 0.75].forEach((at) => tl.to('.side', { x: -4, duration: 0.1, yoyo: true, repeat: 1 }, at))
    tl.to('.sheet', { y: 0, duration: 0.6, ease: 'power3.out' }, 1.05)
    pop(tl, '.ok', 2)
    go(tl, '.dot', [[122, 163], [274, 163]], 0.9, 2.6)
    pop(tl, '.slot', 3.4)
    fade(tl, '.dot', 3.5)
  },
}

const mobileApis: Scene = {
  art: (
    <>
      <path className="s-thin" d="M76 76H214M252 100v56q0 10-10 10H200" />
      <Card x={14} y={14} w={62} h={124} r={12} />
      <path className="s-ink" d="M38 23h14" />
      <Bar x={26} y={40} w={38} />
      <Bar name="s-mid value" x={26} y={56} w={30} />
      <Bar name="s-mid value" x={26} y={72} w={38} />
      <text x="45" y="156" textAnchor="middle">phone</text>
      <circle className="s-box" cx="145" cy="76" r="18" />
      <path className="s-ink shackle" d="M140.5 75v-4a4.5 4.5 0 0 1 9 0v4" />
      <rect className="s-fill" x="137.5" y="75" width="15" height="11" rx="2.5" />
      <text className="s-b" x="145" y="46" textAnchor="middle">JWT</text>
      <Card x={214} y={52} w={76} h={48} />
      <text className="s-b" x="252" y="76" dominantBaseline="central" textAnchor="middle">Gateway</text>
      <Window x={100} y={126} w={100} h={74} />
      <Bar name="s-mid value" x={114} y={164} w={56} />
      <Bar name="s-mid value" x={114} y={180} w={72} />
      <text x="212" y="196">web</text>
      <circle className="s-mid stranger" r="6" />
      <Dot name="dot a" />
      <Dot name="dot b" />
    </>
  ),
  play(tl) {
    hide('.dot, .stranger')
    // No token: turned away at the lock.
    go(tl, '.stranger', [[76, 76], [122, 76]], 0.5, 0.3)
    tl.to('.stranger', { x: 86, y: 100, autoAlpha: 0, duration: 0.5, ease: 'power2.out' }, 0.85)
    go(tl, '.a', [[76, 76], [122, 76]], 0.5, 1.6)
    tl.to('.shackle', { y: -4, duration: 0.2 }, 2.1)
    go(tl, '.a', [[122, 76], [226, 76]], 0.6, 2.3)
    tl.to('.shackle', { y: 0, duration: 0.2 }, 2.9)
    go(tl, '.b', [[252, 100], [252, 160], [246, 166], [170, 166]], 0.9, 3.2)
    go(tl, '.a', [[214, 76], [64, 76]], 0.9, 3.2)
    fade(tl, '.dot', 4.1)
    pop(tl, '.value', 4.1)
  },
}

/* ── Bitnine ── */
const balancing: Scene = {
  art: (
    <>
      <path className="s-thin" d="M10 110H92M176 110l54-74M176 110h54M176 110l54 74" />
      {[14, 88, 162].map((y) => <Server key={y} x={230} y={y} />)}
      <text x="10" y="70">Cypher queries</text>
      {Array.from({ length: 9 }, (_, i) => <Dot key={i} name={`dot d${i}`} r={5} />)}
      <Card x={90} y={86} w={88} h={48} />
      <text className="s-b" x="134" y="110" dominantBaseline="central" textAnchor="middle">Pgpool-II</text>
    </>
  ),
  play(tl) {
    hide('.dot')
    for (let i = 0; i < 9; i++) {
      const to: Point = [245 + Math.floor(i / 3) * 14, 30 + (i % 3) * 74]
      go(tl, `.d${i}`, [[10, 110], [176, 110], to], 1.3, 0.3 + i * 0.36)
    }
  },
}

const asks = [
  { text: 'MATCH (n) RETURN n', kind: 'read', to: 150 },
  { text: "CREATE (n:Person)", kind: 'write', to: 58 },
  { text: 'MATCH (a)-[r]->(b)', kind: 'read', to: 242 },
]
const routing: Scene = {
  art: (
    <>
      <path className="s-thin" d="M150 40v32M150 106 58 146M150 106v40M150 106l92 40" />
      {[['main', 58], ['replica', 150], ['replica', 242]].map(([name, x]) => (
        <g key={x}>
          <Server x={Number(x) - 32} y={146} w={64} h={42} />
          <text className={name === 'main' ? 's-b' : ''} x={x} y="208" textAnchor="middle">{name}</text>
        </g>
      ))}
      {asks.map((_, i) => <Dot key={i} name={`dot d${i}`} r={5} />)}
      <Card x={40} y={10} w={220} h={30} />
      {asks.map((ask, i) => (
        <text className={`s-code ask k${i}`} key={ask.text} x="150" y="25" dominantBaseline="central" textAnchor="middle">{ask.text}</text>
      ))}
      <path className="s-redline scan" d="M0 11v28" />
      <Card x={104} y={72} w={92} h={34} />
      <text className="s-b" x="150" y="89" dominantBaseline="central" textAnchor="middle">Pgpool-II</text>
      {asks.map((ask, i) => <text className={`s-r kind w${i}`} key={ask.text} x="208" y="89" dominantBaseline="central">{ask.kind}</text>)}
    </>
  ),
  play(tl) {
    hide('.dot, .ask, .kind, .scan')
    asks.forEach((ask, i) => {
      const at = 0.2 + i * 1.75
      show(tl, `.k${i}`, at)
      tl.set('.scan', { x: 48, autoAlpha: 1 }, at + 0.25)
      tl.to('.scan', { x: 252, duration: 0.55, ease: 'none' }, at + 0.25)
      tl.set('.scan', { autoAlpha: 0 }, at + 0.8)
      go(tl, `.d${i}`, [[150, 40], [150, 106], [ask.to, 160]], 0.75, at + 0.85)
      show(tl, `.w${i}`, at + 0.95)
      if (i < asks.length - 1) fade(tl, `.k${i}, .w${i}`, at + 1.5)
    })
  },
}

const people: Point[] = [[82, 118], [222, 116], [66, 176], [234, 178], [150, 192]]
const viewer: Scene = {
  art: (
    <>
      <Window h={204} />
      <circle className="s-mid" cx="28" cy="46" r="4" />
      <circle className="s-red on" cx="28" cy="46" r="4.5" />
      <text className="on" x="39" y="46" dominantBaseline="central">connected</text>
      <Card x={22} y={60} w={256} h={28} r={7} />
      <clipPath id="work-typed"><rect className="typed" x="30" y="62" width="180" height="24" /></clipPath>
      <text className="s-code" x="32" y="74" dominantBaseline="central" clipPath="url(#work-typed)">MATCH (a)-[r]-&gt;(b)</text>
      <Pill name="run" x={230} y={64} w={44} h={20} text="Run" />
      {people.map(([x, y], i) => <path className="s-ink edge" pathLength={1} key={i} d={`M150 146 ${x} ${y}`} />)}
      {people.map(([x, y], i) => <circle className="s-box node" key={i} cx={x} cy={y} r="9" />)}
      <circle className="s-red hub" cx="150" cy="146" r="11" />
    </>
  ),
  play(tl) {
    pop(tl, '.on', 0.4)
    gsap.set('.typed', { attr: { width: 0 } })
    tl.to('.typed', { attr: { width: 180 }, duration: 1.3, ease: 'steps(18)' }, 1)
    press(tl, '.run', 2.5)
    pop(tl, '.hub', 2.7)
    draw(tl, '.edge', 3, 0.5, 0.15)
    pop(tl, '.node', 3.2, 0.15)
  },
}

const deploy: Scene = {
  art: (
    <>
      <path className="s-thin" d="M18 44H92M176 44h46" />
      {[18, 38, 58].map((x) => <circle className="s-box" key={x} cx={x} cy="44" r="5" />)}
      <text x="10" y="90">git push</text>
      <Card x={92} y={16} w={84} h={56} />
      {[30, 44, 58].map((y, i) => (
        <g key={y}>
          <Bar x={104} y={y - 3} w={[36, 28, 32][i]} h={6} />
          <Tick name="step" x={160} y={y} />
        </g>
      ))}
      <text className="s-b" x="134" y="90" textAnchor="middle">GitHub Actions</text>
      <Server x={222} y={16} w={66} h={56} />
      <text className="s-b" x="290" y="90" textAnchor="end">DigitalOcean</text>
      <g className="site">
        <Window x={50} y={108} w={200} h={104} title="AgeDB-Cloud" />
        <path className="s-ink" d="M150 170 104 152M150 170l48-18M150 170l-40 24M150 170l46 24" />
        {[[104, 152], [198, 152], [110, 194], [196, 194]].map(([x, y]) => <circle className="s-box" key={`${x}${y}`} cx={x} cy={y} r="7" />)}
        <circle className="s-red" cx="150" cy="170" r="9" />
      </g>
      <Dot />
    </>
  ),
  play(tl) {
    hide('.dot')
    gsap.set('.site', { y: 24, autoAlpha: 0 })
    go(tl, '.dot', [[18, 44], [58, 44]], 0.5, 0.3)
    go(tl, '.dot', [[58, 44], [92, 44]], 0.4, 1)
    pop(tl, '.step', 1.5, 0.45)
    go(tl, '.dot', [[176, 44], [255, 38]], 0.7, 3)
    tl.to('.site', { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' }, 3.8)
  },
}

/** In the order of each job's points in src/data/experience.ts. */
export const scenes: Record<string, Scene[]> = {
  xstryv: [messaging, applicants, caching, race, hiring],
  datapulse: [faster, googlePay, migration, support, applePay, mobileApis],
  bitnine: [balancing, routing, viewer, deploy],
}
