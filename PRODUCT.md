# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(A React + Vite web app shipped as an Apple Silicon macOS desktop app through Electron. The browser workflow, `npm run dev`, must keep working.)

## Users

Anyone preparing for investment-banking interviews (spring weeks, internships, graduate roles) who downloads the app from GitHub. They study alone, at a desk, often in long sessions in the weeks before interviews, and come back to it day after day.

## Product Purpose

Superday (called IB Prep until 0.2.0) is offline finance interview preparation: technical flashcards, scenarios, deal walks, three-statement and valuation exercises, mental maths and behavioural practice. One documented mastery calculation turns every saved result into a level per concept, so the learner can see what they know and what to practise next. Success is a candidate who walks into interviews having practised every technical area, with evidence of it.

## Positioning

Everything runs and stays on the learner's Mac: no account, no server, no AI at runtime. Graded exercises (Deal Walks, Three Statements, Valuation Builder, Quick Maths) sit beside self-rated flashcards, and the mastery model keeps the two kinds of evidence apart. The Skill Tree opens concepts only as their prerequisites are completed.

## Operating Context

- Desktop, keyboard-heavy: Space flips cards, 1–4 grade, A–E answer Deal Walk stages; bindings are customisable.
- Content is JSON, bundled and importable as packs (Settings → Content); content is generated outside the app.
- Progress lives in IndexedDB on the device; backups are exported and restored by the learner.

## Capabilities and Constraints

- Modes in scope: Dashboard, Questions, Scenarios, Deal Walks, Three Statements, Valuation Builder, Quick Maths, Behavioural, Skill Tree, History, Settings. No other modes until asked.
- Fully offline: no network requests, no hosted fonts or assets.
- Settings → Appearance lets the learner recolour the app (background, panels, accent, text) at run time, so components take colours only from theme tokens. Right/wrong colours stay fixed.
- Content and concept IDs are stable and never renamed.

## Brand Commitments

- Name: Superday. Keep the app's own name and logo mark; restyle the mark to match the current visual system. Do not borrow another product's name or logo.

## Evidence on Hand

- Bundled bank: 355 questions, 43 scenarios, 85 concepts, 84 multiple-choice questions in 14 deal processes, 37 three-statement exercises, 13 valuation exercises, 73 quick-maths questions, 63 behavioural questions (`content-packs/ib-interview-core.json`).
- README screenshots use generated sample progress, not real study history. There are no testimonials, user counts or outcomes; none may be invented.

## Product Principles

1. The learner's data never leaves the device.
2. Graded evidence and self-ratings are never blended into one claim.
3. Every screen answers "what should I practise next?" faster than the last version did.
4. Dense information is fine; decoration that is not information is not.

## Accessibility & Inclusion

Reduced-motion users get fades in place of movement. Colour never carries meaning alone (levels are also written out). Keyboard operation for every study mode.
