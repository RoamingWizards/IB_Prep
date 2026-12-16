// The Teach me button widening on hover shoves aside whatever it would run into: each item gets a small knock, tips a
// little, slides on and settles where it stops. Anything it bumps into on the way is knocked on in turn, more gently.
// Items stay where they land; leaving the mode mounts a fresh page, which puts everything back.

/** Items bigger than this are treated as containers, not objects to knock about. */
const MAX_W = 420
const MAX_H = 90
const MAX_CHAIN = 6

/** How far each item has been knocked so far (negative: to the left). */
const offsets = new WeakMap<Element, number>()

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

const WHOLE = new Set(["BUTTON", "A", "KBD", "INPUT", "SELECT", "TEXTAREA", "LABEL", "IMG"])

const visibleChildren = (el: Element) => [...el.children].filter((c) => c.getBoundingClientRect().width > 0).length

/** The small, visible things on the page: the outermost element that fits within an object's size and shows something. */
function objectsIn(root: Element): HTMLElement[] {
  const out: HTMLElement[] = []
  const walk = (el: Element) => {
    for (const child of el.children) {
      if (!(child instanceof HTMLElement) && !(child instanceof SVGElement)) continue
      if (child.tagName === "DIALOG") continue
      const r = child.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const shows = (child.textContent ?? "").trim() !== "" || child.tagName.toLowerCase() === "svg" || child.querySelector("svg")
      // A control is one object; any other element holding several visible pieces is a group, whose pieces move apart.
      const whole = WHOLE.has(child.tagName) || visibleChildren(child) < 2
      if (r.width <= MAX_W && r.height <= MAX_H && shows && whole && child instanceof HTMLElement) out.push(child)
      else walk(child)
    }
  }
  walk(root)
  return out
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

const overlapY = (a: Box, b: Box) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)

/** Knock aside whatever lies in `box` (the button at full width) inside `root`. */
export function nudgeAside(root: Element, box: Box) {
  const items = objectsIn(root)
  const moves = new Map<HTMLElement, { push: number; slide: number; depth: number }>()
  const boxes = new Map(items.map((el) => [el, el.getBoundingClientRect() as Box]))
  const queue: { box: Box; depth: number; self?: HTMLElement }[] = [{ box, depth: 0 }]

  while (queue.length) {
    const { box: pusher, depth, self } = queue.shift()!
    if (depth >= MAX_CHAIN) continue
    for (const el of items) {
      if (el === self || moves.has(el) || el.contains(self ?? null) || (self && self.contains(el))) continue
      const r = boxes.get(el)!
      // Only what sits in the same row and reaches into the pusher, not what lies wholly to its right.
      if (overlapY(r, pusher) < 4 || r.right <= pusher.left || r.left >= pusher.right) continue
      const push = r.right - pusher.left + 4
      const slide = Math.max(3, 12 - depth * 3)
      moves.set(el, { push, slide, depth })
      const moved = { left: r.left - push - slide, right: r.right - push - slide, top: r.top, bottom: r.bottom }
      boxes.set(el, moved)
      queue.push({ box: moved, depth: depth + 1, self: el })
    }
  }

  for (const [el, { push, slide, depth }] of moves) {
    const from = offsets.get(el) ?? 0
    const to = from - push - slide
    offsets.set(el, to)
    if (getComputedStyle(el).display === "inline") el.style.display = "inline-block"
    el.style.transformOrigin = "50% 100%"
    const previous = el.getAnimations().filter((a) => a.id === "nudge")
    if (reduceMotion()) {
      const a = el.animate([{ transform: `translateX(${to}px)` }], { duration: 0, fill: "forwards" })
      a.id = "nudge"
    } else {
      // A knock (with a slight tip), then a short slide that eases to rest.
      const a = el.animate(
        [
          { transform: `translateX(${from}px) rotate(0deg)`, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" },
          { transform: `translateX(${from - push}px) rotate(-4deg)`, offset: 0.3, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
          { transform: `translateX(${to - 2}px) rotate(1.5deg)`, offset: 0.75 },
          { transform: `translateX(${to}px) rotate(0deg)` },
        ],
        { duration: 620, delay: 60 + depth * 110, fill: "both" },
      )
      a.id = "nudge"
    }
    for (const p of previous) p.cancel()
  }
}
