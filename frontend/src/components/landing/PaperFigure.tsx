/*
 * WHAT THIS FILE IS FOR
 * Tiny schematic figures, one per paper, drawn in SVG with theme colours: what each paper's key
 * diagram looks like at a glance (KV-cache blocks, ZeRO partitions, Orca's iteration batches, a TVM
 * fused graph, FlexGen's memory hierarchy). Decorative only, so hidden from screen readers.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperSheetCard -> <PaperFigure kind={sheet.figure} />
 *
 * ON THE FRONTEND
 *   The boxed figure on each drifting paper page.
 */
import type { ReactElement } from 'react'

import type { FigureKind } from '@/features/landing/PaperSheet'

const INK = 'var(--fg-muted)'
const LINE = 'var(--line-strong)'
const ACCENT = 'var(--optimized)'
const BASE = 'var(--baseline)'

function KvBlocks() {
  const mapped = new Set([1, 4, 6, 9, 13, 18, 20, 27])
  return (
    <>
      {[0, 1, 2].map((r) => (
        <rect key={`t${r}`} x={8} y={14 + r * 20} width={34} height={14} rx={2} fill="none" stroke={INK} />
      ))}
      <text x={8} y={9} fontSize={7} fill={INK} fontFamily="var(--font-mono)">block table</text>
      {Array.from({ length: 32 }, (_, i) => (
        <rect
          key={i}
          x={110 + (i % 8) * 15}
          y={10 + Math.floor(i / 8) * 18}
          width={12}
          height={14}
          rx={1.5}
          fill={mapped.has(i) ? ACCENT : 'none'}
          fillOpacity={mapped.has(i) ? 0.75 : 1}
          stroke={mapped.has(i) ? ACCENT : LINE}
        />
      ))}
      <path d="M42 21 C 75 21, 80 16, 128 17 M42 41 C 75 41, 80 55, 113 52 M42 61 C 75 61, 90 70, 200 71" fill="none" stroke={ACCENT} strokeWidth={1} />
    </>
  )
}

function Partition() {
  const colors = [BASE, ACCENT, INK]
  return (
    <>
      {[0, 1, 2, 3].map((gpu) => (
        <g key={gpu} transform={`translate(${10 + gpu * 58} 8)`}>
          <text x={0} y={6} fontSize={7} fill={INK} fontFamily="var(--font-mono)">GPU {gpu}</text>
          {colors.map((c, s) => (
            <g key={s}>
              <rect x={0} y={12 + s * 22} width={48} height={16} rx={2} fill="none" stroke={LINE} />
              <rect x={gpu * 12} y={12 + s * 22} width={12} height={16} rx={2} fill={c} fillOpacity={0.7} />
            </g>
          ))}
        </g>
      ))}
    </>
  )
}

function Iteration() {
  const rows = [
    [0, 5],
    [1, 3],
    [3, 7],
    [5, 8],
  ]
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={20 + i * 26} y1={6} x2={20 + i * 26} y2={84} stroke={LINE} strokeDasharray="2 3" />
      ))}
      {rows.map(([start = 0, end = 0], r) => (
        <rect key={r} x={20 + start * 26 + 2} y={12 + r * 18} width={(end - start) * 26 - 4} height={11} rx={2} fill={r % 2 ? BASE : ACCENT} fillOpacity={0.7} />
      ))}
    </>
  )
}

function Graph() {
  const nodes: [number, number][] = [
    [20, 45],
    [70, 20],
    [70, 70],
    [125, 45],
    [175, 45],
    [222, 45],
  ]
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
    [3, 4],
    [4, 5],
  ]
  return (
    <>
      <rect x={108} y={28} width={135} height={34} rx={8} fill={ACCENT} fillOpacity={0.08} stroke={ACCENT} strokeDasharray="3 3" />
      {edges.map(([a, b]) => {
        const [x1, y1] = nodes[a] ?? [0, 0]
        const [x2, y2] = nodes[b] ?? [0, 0]
        return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} />
      })}
      {nodes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={8} fill="var(--surface)" stroke={i >= 3 ? ACCENT : INK} strokeWidth={1.25} />
      ))}
    </>
  )
}

function Hierarchy() {
  const tiers = ['GPU', 'CPU', 'Disk']
  return (
    <>
      {tiers.map((tier, i) => (
        <g key={tier}>
          <rect x={30 + i * 20} y={8 + i * 27} width={180 - i * 40} height={20} rx={3} fill={i === 0 ? ACCENT : 'none'} fillOpacity={0.15} stroke={i === 0 ? ACCENT : LINE} />
          <text x={38 + i * 20} y={21 + i * 27} fontSize={7.5} fill={INK} fontFamily="var(--font-mono)">{tier}</text>
        </g>
      ))}
      <path d="M220 18 v54 M214 66 l6 6 6-6 M228 18 v54 M222 24 l6-6 6 6" fill="none" stroke={BASE} />
    </>
  )
}

const FIGURES: Record<FigureKind, () => ReactElement> = {
  'kv-blocks': KvBlocks,
  partition: Partition,
  iteration: Iteration,
  graph: Graph,
  hierarchy: Hierarchy,
}

export function PaperFigure({ kind }: { kind: FigureKind }) {
  const Figure = FIGURES[kind]
  return (
    <svg viewBox="0 0 250 90" className="h-auto w-full" aria-hidden focusable="false">
      <Figure />
    </svg>
  )
}
