/** What the Experience scenes are drawn with. Styles: .work-stage in index.css. */
export const Dot = ({ name = 'dot', r = 6 }: { name?: string; r?: number }) => <circle className={`s-red ${name}`} r={r} />
export const Cursor = () => <path className="s-cursor cursor" d="M0 0V15L4 11.5 7 17.5 9.6 16.2 6.7 10.5 12 10Z" />
export const Tick = ({ x, y, name = '' }: { x: number; y: number; name?: string }) => (
  <path className={`s-ink ${name}`} d={`M${x - 5} ${y}l3.6 3.8 6.6-7.6`} />
)
export const Bar = ({ x, y, w, h = 8, name = 's-soft' }: { x: number; y: number; w: number; h?: number; name?: string }) => (
  <rect className={name} x={x} y={y} width={w} height={h} rx={Math.min(h / 2, 9)} />
)
export const Card = ({ x, y, w, h, r = 9, name = '' }: { x: number; y: number; w: number; h: number; r?: number; name?: string }) => (
  <rect className={`s-box ${name}`} x={x} y={y} width={w} height={h} rx={r} />
)
export const Pill = ({ x, y, w, h = 28, text, name = '', look = 's-fill' }: { x: number; y: number; w: number; h?: number; text: string; name?: string; look?: string }) => (
  <g className={name}>
    <rect className={look} x={x} y={y} width={w} height={h} rx={h / 2} />
    <text className={look === 's-box' ? 's-b' : 's-on'} x={x + w / 2} y={y + h / 2} dominantBaseline="central" textAnchor="middle">
      {text}
    </text>
  </g>
)
export const Database = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => {
  const arc = `a${w / 2} 8 0 0 0`
  return <path className="s-box" d={`M${x} ${y + 8}v${h - 16}${arc} ${w} 0v${16 - h}${arc} ${-w} 0${arc} ${w} 0`} />
}
export const Window = ({ y = 8, h, x = 10, w = 280, title }: { y?: number; h: number; x?: number; w?: number; title?: string }) => (
  <>
    <Card x={x} y={y} w={w} h={h} r={11} />
    <path className="s-thin" d={`M${x + 1} ${y + 24}h${w - 2}`} />
    {title ? (
      <text className="s-b" x={x + 13} y={y + 17}>{title}</text>
    ) : (
      [0, 9, 18].map((d) => <circle className="s-soft" key={d} cx={x + 15 + d} cy={y + 12} r="3" />)
    )}
  </>
)
export const Server = ({ x, y, w = 58, h = 44 }: { x: number; y: number; w?: number; h?: number }) => (
  <>
    <Card x={x} y={y} w={w} h={h} />
    <path className="s-thin" d={`M${x + 9} ${y + h - 11}h${w - 18}`} />
  </>
)
export const Person = ({ x, y, name = '', head = 's-box' }: { x: number; y: number; name?: string; head?: string }) => (
  <g className={name}>
    <circle className={head} cx={x} cy={y} r="8" />
    <path className="s-box" d={`M${x - 14} ${y + 27}a14 14 0 0 1 28 0`} />
  </g>
)
