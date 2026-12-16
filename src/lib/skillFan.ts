// Skill Tree layout: one tree per origin concept, fanned out downwards from it. Pure.
//
// Generation = the longest prerequisite path back to the origin, counted inside that origin's tree, so a concept
// keeps its generation as the tree grows. Lines join only neighbouring generations. Every concept is hung from one
// "primary" parent, which makes a true tree: its branches take neighbouring slices of the fan, so those lines can
// never cross. A concept's other parents in the generation above (at most three lines in all) are drawn only when
// the line crosses none already drawn. A prerequisite that is not drawn is still a prerequisite: the details panel
// lists every one.

export interface Tree {
  origin: string
  /** Every concept reachable from the origin, locked or not. */
  members: Set<string>
  generation: Map<string, number>
}

export interface FanEdge {
  from: string
  to: string
  /** Sampled path, for an SVG `d`. Same number of points for every edge, so paths can animate into each other. */
  d: string
}

export interface FanLayout {
  /** False when a line crosses another or passes over an icon: such a drawing is not used. */
  valid: boolean
  pos: Map<string, { x: number; y: number }>
  edges: FanEdge[]
  width: number
  height: number
}

/** Concepts with no prerequisite, in content order. */
export function originsOf(ids: readonly string[], needs: ReadonlyMap<string, readonly string[]>): string[] {
  return ids.filter((id) => (needs.get(id) ?? []).length === 0)
}

export function treeOf(origin: string, needs: ReadonlyMap<string, readonly string[]>, leadsTo: ReadonlyMap<string, readonly string[]>): Tree {
  const members = new Set([origin])
  const stack = [origin]
  while (stack.length > 0) {
    for (const d of leadsTo.get(stack.pop()!) ?? []) {
      if (members.has(d)) continue
      members.add(d)
      stack.push(d)
    }
  }
  const generation = new Map<string, number>([[origin, 0]])
  const gen = (id: string, guard: Set<string>): number => {
    const known = generation.get(id)
    if (known !== undefined) return known
    if (guard.has(id)) return 0 // cycle in malformed data
    guard.add(id)
    const parents = (needs.get(id) ?? []).filter((p) => members.has(p))
    const g = parents.length === 0 ? 0 : 1 + Math.max(...parents.map((p) => gen(p, guard)))
    generation.set(id, g)
    return g
  }
  for (const id of members) gen(id, new Set())
  return { origin, members, generation }
}

/** Parents a line may come from: in the same tree, one generation up. Content order. */
export function lineParents(id: string, tree: Tree, needs: ReadonlyMap<string, readonly string[]>): string[] {
  const g = tree.generation.get(id)!
  return (needs.get(id) ?? []).filter((p) => tree.members.has(p) && tree.generation.get(p) === g - 1).slice(0, 3)
}

/** The concept and everything above it by lines, back to the origin. */
export function lineageOf(id: string, tree: Tree, needs: ReadonlyMap<string, readonly string[]>): Set<string> {
  const out = new Set([id])
  const up = [id]
  while (up.length > 0) {
    for (const p of lineParents(up.pop()!, tree, needs)) {
      if (out.has(p)) continue
      out.add(p)
      up.push(p)
    }
  }
  return out
}

/** The concept's branch: its lineage, and everything shown below it. */
export function branchOf(id: string, tree: Tree, shown: ReadonlySet<string>, needs: ReadonlyMap<string, readonly string[]>): Set<string> {
  const out = lineageOf(id, tree, needs)
  const down = [id]
  while (down.length > 0) {
    const at = down.pop()!
    for (const c of shown) {
      if (out.has(c) || !lineParents(c, tree, needs).includes(at)) continue
      out.add(c)
      down.push(c)
    }
  }
  return out
}

export interface FanSpacing {
  /** Horizontal room per slot: neighbours in a generation are at least this far apart. */
  slot: number
  /** Vertical distance between generations, before the fan's bow. */
  row: number
  /** How far the outermost concepts of the widest generation are pushed further out, as a share of `row`. */
  bow: number
  /** Where lines leave a concept (below its name) and arrive (top of its icon), measured down from the icon's centre. */
  out: number
  in: number
  pad: { left: number; right: number; top: number; bottom: number }
}

/** Down the page, names under the icons. */
export const FAN: FanSpacing = { slot: 132, row: 172, bow: 0.7, out: 90, in: 34, pad: { left: 72, right: 72, top: 40, bottom: 100 } }
/** Down the page, icons only (names on hover). */
export const COMPACT: FanSpacing = { slot: 68, row: 96, bow: 0.5, out: 32, in: 32, pad: { left: 40, right: 40, top: 40, bottom: 40 } }
/** An only child sways this share of a slot to alternate sides, so a chain reads as a branch, not a ruled line. */
const SWAY = 0.32
/** Furthest a child drops below its parent's next row. */
const MAX_DROP = 3
/** Least sideways gap, in slots, between icons on different rows that a line runs between. */
const STAGGER = 0.7
/** Points per line: the same for every line, so one can animate into another. */
const SAMPLES = 16

/** `shown` must hold the origin; `order` is content order, used to break ties. */
export function fanLayout(
  tree: Tree,
  shown: ReadonlySet<string>,
  needs: ReadonlyMap<string, readonly string[]>,
  order: readonly string[],
  space: FanSpacing = FAN,
  /**
   * How to trade width for height. `wrap`: a concept's children zigzag over extra staggered rows when there are more
   * than this many. `depth`: branches may drop into spare rows, keeping within this many rows. Neither: one row per
   * generation.
   */
  arrange: { wrap?: number; depth?: number } = {},
  /** Leave the lines out: for trying sizes cheaply before drawing the chosen one. */
  withEdges = true,
): FanLayout {
  const rank = new Map(order.map((id, i) => [id, i]))
  const ids = [...shown].filter((id) => tree.members.has(id))
  const parentsOf = new Map(ids.map((id) => [id, lineParents(id, tree, needs).filter((p) => shown.has(p))]))
  const byGen: string[][] = []
  for (const id of ids) (byGen[tree.generation.get(id)!] ??= []).push(id)

  // Order each generation under the one above it, and pick each concept's primary parent.
  const index = new Map<string, number>([[tree.origin, 0]])
  const primary = new Map<string, string>()
  const children = new Map<string, string[]>()
  byGen[0] = [tree.origin]
  for (let g = 1; g < byGen.length; g++) {
    const row = (byGen[g] ?? []).filter((id) => (parentsOf.get(id) ?? []).length > 0)
    const key = (id: string) => {
      const ps = parentsOf.get(id)!.map((p) => index.get(p)!)
      return { first: Math.min(...ps), mean: ps.reduce((a, b) => a + b, 0) / ps.length }
    }
    const keys = new Map(row.map((id) => [id, key(id)]))
    row.sort((a, b) => keys.get(a)!.first - keys.get(b)!.first || keys.get(a)!.mean - keys.get(b)!.mean || rank.get(a)! - rank.get(b)!)
    row.forEach((id, i) => {
      index.set(id, i)
      const p = parentsOf.get(id)!.reduce((best, q) => (index.get(q)! < index.get(best)! ? q : best))
      primary.set(id, p)
      children.set(p, [...(children.get(p) ?? []), id])
    })
    byGen[g] = row
  }

  // Packing. Levels count rows down the page; a child sits at least one row below its primary parent but may
  // drop further (keeping sibling order) when that tucks its branch into empty room beside earlier branches, as
  // long as the tree stays within `depth` rows. Every row keeps one slot between neighbours; siblings stay in order
  // at least `STAGGER` of a slot apart (a whole slot on the same row); a dropped child sits right of everything in the
  // rows its line passes through, so the line has a clear path. A parent sits midway between its first and last
  // child. A level never decides which lines may be drawn: generations do.
  type Spot = { s: number; l: number }
  const pack = (id: string, budget: number): Map<string, Spot> => {
    const kids = children.get(id) ?? []
    const out = new Map<string, Spot>()
    const right = new Map<number, number>()
    const roots: Spot[] = []
    kids.forEach((k, i) => {
      const sub = pack(k, budget - 1)
      const h = Math.max(...[...sub.values()].map((v) => v.l))
      const kroot = sub.get(k)!.s
      let best: { shift: number; kl: number; extent: number } | null = null
      const lanes = Math.max(1, Math.ceil(kids.length / (arrange.wrap ?? Infinity)))
      const levels =
        arrange.depth === undefined
          ? [1 + (i % lanes)]
          : Array.from({ length: Math.max(0, Math.min(MAX_DROP, budget - 1 - h)) + 1 }, (_, d) => 1 + d)
      for (const kl of levels) {
        let shift = -Infinity
        for (const v of sub.values()) {
          const edge = right.get(v.l + kl)
          if (edge !== undefined) shift = Math.max(shift, edge + 1 - v.s)
        }
        for (let l = 1; l < kl; l++) {
          const edge = right.get(l)
          if (edge !== undefined) shift = Math.max(shift, edge + STAGGER - kroot)
        }
        if (i > 0) shift = Math.max(shift, roots[i - 1].s + (roots[i - 1].l === kl ? 1 : STAGGER) - kroot)
        if (shift === -Infinity) shift = 0
        const extent = Math.max(...[...sub.values()].map((v) => v.s + shift))
        if (!best || extent < best.extent - 1e-9) best = { shift, kl, extent }
      }
      for (const [n, v] of sub) {
        const spot = { s: v.s + best!.shift, l: v.l + best!.kl }
        out.set(n, spot)
        right.set(spot.l, Math.max(right.get(spot.l) ?? -Infinity, spot.s))
      }
      roots.push(out.get(k)!)
    })
    out.set(id, { s: roots.length === 0 ? 0 : (roots[0].s + roots[roots.length - 1].s) / 2, l: 0 })
    return out
  }
  const natural = Math.max(...ids.map((id) => tree.generation.get(id) ?? 0))
  const spots = pack(tree.origin, Math.max(arrange.depth ?? 0, natural))
  const slot = new Map([...spots].map(([id, v]) => [id, v.s]))
  const level = new Map([...spots].map(([id, v]) => [id, v.l]))
  const lv = (id: string) => level.get(id)!
  const rows: string[][] = []
  for (const id of ids) if (level.has(id)) (rows[lv(id)] ??= []).push(id)
  for (const row of rows) row?.sort((p, q) => slot.get(p)! - slot.get(q)!)
  for (let r = 1; r < rows.length; r++) {
    ;(rows[r] ?? []).forEach((id, i, row) => {
      if ((children.get(primary.get(id)!) ?? []).length !== 1) return
      const near = Math.min(i > 0 ? slot.get(id)! - slot.get(row[i - 1])! - 1 : Infinity, i < row.length - 1 ? slot.get(row[i + 1])! - slot.get(id)! - 1 : Infinity)
      slot.set(id, slot.get(id)! + (r % 2 === 0 ? 1 : -1) * Math.min(SWAY, Math.max(0, near)))
    })
  }

  // Worked out in tree space (across = slot, along = depth), then turned to the page at the end.
  // Rows are bowed away from the origin, so the tree fans out from it.
  const centre = slot.get(tree.origin)!
  const reach = Math.max(1, ...[...slot.values()].map((v) => Math.abs(v - centre)))
  const drop = (space.bow * space.row) / (reach * reach)
  // A concept always sits far enough below each parent for the line between them to fan out.
  const gapBelow = space.out + space.in + 28
  const tp = new Map<string, { a: number; g: number }>()
  for (let r = 0; r < rows.length; r++) {
    for (const id of rows[r] ?? []) {
      const dx = slot.get(id)! - centre
      let along = r * space.row + drop * dx * dx
      const p = primary.get(id)
      if (p) along = Math.max(along, tp.get(p)!.g + gapBelow)
      tp.set(id, { a: dx * space.slot, g: along })
    }
  }
  // The tree grows down the page: across is x, along is y. (Measured: sideways makes the widest trees smaller.)
  const toPage = (a: number, g: number) => ({ x: a, y: g })
  const raw = new Map([...tp].map(([id, p]) => [id, toPage(p.a, p.g)]))
  const minX = Math.min(...[...raw.values()].map((p) => p.x)) - space.pad.left
  const maxX = Math.max(...[...raw.values()].map((p) => p.x)) + space.pad.right
  const minY = Math.min(...[...raw.values()].map((p) => p.y)) - space.pad.top
  const maxY = Math.max(...[...raw.values()].map((p) => p.y)) + space.pad.bottom
  const shift = (p: { x: number; y: number }) => ({ x: p.x - minX, y: p.y - minY })
  const pos = new Map([...raw].map(([id, p]) => [id, (({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))(shift(p))]))

  // A line leaves the parent below its name and arrives at the child's icon as an
  // S-curve: it sets off towards the child, so lines from one parent fan apart at once, and arrives head-on.
  const curve = (from: string, to: string) => {
    const A = tp.get(from)!
    const B = tp.get(to)!
    const g0 = A.g + space.out
    const g1 = B.g - space.in
    const c1a = A.a + (B.a - A.a) * 0.5
    const c1g = g0 + (g1 - g0) * 0.3
    const c2g = g1 - (g1 - g0) * 0.45
    const pts: [number, number][] = []
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES
      const u = 1 - t
      const a = u * u * u * A.a + 3 * u * u * t * c1a + 3 * u * t * t * B.a + t * t * t * B.a
      const g = u * u * u * g0 + 3 * u * u * t * c1g + 3 * u * t * t * c2g + t * t * t * g1
      const p = shift(toPage(a, g))
      pts.push([p.x, p.y])
    }
    return pts
  }
  const hit = (p: [number, number][], q: [number, number][]) => {
    const side = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
    for (let i = 1; i < p.length; i++)
      for (let j = 1; j < q.length; j++)
        if (side(p[i - 1], p[i], q[j - 1]) * side(p[i - 1], p[i], q[j]) < 0 && side(q[j - 1], q[j], p[i - 1]) * side(q[j - 1], q[j], p[i]) < 0) return true
    return false
  }

  const size = { width: Math.round(maxX - minX), height: Math.round(maxY - minY) }
  if (!withEdges) return { pos, edges: [], valid: true, ...size }

  // Does a line pass over any icon (or, with names shown, any name) other than its own two ends?
  const named = space.out > space.in
  const overNode = (pts: [number, number][], from: string, to: string) =>
    [...pos].some(([id, c]) =>
      id !== from && id !== to &&
      pts.some(([x, y]) => Math.hypot(x - c.x, y - c.y) < 34 || (named && Math.abs(x - c.x) < 58 && y > c.y && y < c.y + 80)),
    )

  // Lines: every primary one, then other parents whose line sets off downwards and crosses no line or icon.
  const drawn: { from: string; to: string; pts: [number, number][] }[] = []
  for (let g = 1; g < byGen.length; g++) for (const id of byGen[g]) drawn.push({ from: primary.get(id)!, to: id, pts: curve(primary.get(id)!, id) })
  let valid = !drawn.some((d) => overNode(d.pts, d.from, d.to))
  for (let i = 0; valid && i < drawn.length; i++)
    for (let j = i + 1; valid && j < drawn.length; j++) {
      const a = drawn[i]
      const b = drawn[j]
      if (a.from !== b.from && a.to !== b.to && a.to !== b.from && a.from !== b.to && hit(a.pts, b.pts)) valid = false
    }
  const extra = ids
    .flatMap((id) =>
      (parentsOf.get(id) ?? [])
        .filter((p) => p !== primary.get(id) && pos.has(p) && pos.has(id) && tp.get(p)!.g + gapBelow <= tp.get(id)!.g)
        .map((p) => ({ from: p, to: id })),
    )
    .sort((a, b) => Math.abs(tp.get(a.from)!.a - tp.get(a.to)!.a) - Math.abs(tp.get(b.from)!.a - tp.get(b.to)!.a))
  for (const e of extra) {
    const pts = curve(e.from, e.to)
    if (!overNode(pts, e.from, e.to) && !drawn.some((d) => d.from !== e.from && d.to !== e.to && hit(d.pts, pts))) drawn.push({ ...e, pts })
  }

  const edges = drawn.map<FanEdge>(({ from, to, pts }) => ({
    from,
    to,
    d: pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" "),
  }))
  return { pos, edges, valid, ...size }
}

/** Below this, names are dropped and the tree is drawn closer together, icons only. */
export const NAMED_MIN_SCALE = 0.85
/** A small tree is drawn larger than life, up to this. */
export const MAX_SCALE = 1.6
/** Extra rows tried beyond what the tree needs, to trade width for height. */
const EXTRA_ROWS = 7

/**
 * The drawing that shows this tree largest in a `w` × `h` box: names if they fit at a readable size, otherwise
 * icons only, trying how many rows to spread it over. Drawings where a line would cross another or pass over an
 * icon are skipped.
 */
export function bestFanLayout(
  tree: Tree,
  shown: ReadonlySet<string>,
  needs: ReadonlyMap<string, readonly string[]>,
  order: readonly string[],
  w: number,
  h: number,
): { layout: FanLayout; compact: boolean; scale: number } {
  const fit = (l: FanLayout) => Math.min(MAX_SCALE, w / l.width, h / l.height)
  const natural = Math.max(...[...shown].filter((id) => tree.members.has(id)).map((id) => tree.generation.get(id) ?? 0))
  const arrangements: { wrap?: number; depth?: number }[] = [
    {},
    ...[8, 6, 5, 4, 3, 2].map((wrap) => ({ wrap })),
    ...Array.from({ length: EXTRA_ROWS + 1 }, (_, i) => ({ depth: natural + i })),
  ]
  const tryAll = (space: FanSpacing) => {
    const options = arrangements.map((a, i) => ({ a, i, scale: fit(fanLayout(tree, shown, needs, order, space, a, false)) }))
    // Largest first; ties (often at the size cap) go to the plainer drawing listed first.
    options.sort((x, y) => y.scale - x.scale || x.i - y.i)
    for (const o of options) {
      const layout = fanLayout(tree, shown, needs, order, space, o.a)
      if (layout.valid) return { layout, scale: fit(layout) }
    }
    const layout = fanLayout(tree, shown, needs, order, space)
    return { layout, scale: fit(layout) }
  }
  const named = tryAll(FAN)
  if (named.scale >= NAMED_MIN_SCALE) return { ...named, compact: false }
  return { ...tryAll(COMPACT), compact: true }
}
