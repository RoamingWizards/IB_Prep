# Superday

**Offline finance interview preparation for macOS, built around investment-banking interviews.** Technical flashcards, deal walks, three-statement and valuation exercises, mental maths, a pen-and-paper LBO, behavioural practice and full mock interviews, with a mastery dashboard and a skill tree that show what to practise next. There is no account and no server: everything runs and stays on your Mac.

An optional AI assistant is off by default and uses your own provider and key. It can answer questions about an exercise, generate content packs, play the interviewer in a mock and mark a finished mock. **Teach me**, the ember button in the top right corner of every exercise, opens a tutor that teaches the ideas behind it by asking you questions.

## About

Superday is named after the final round of finance recruiting: a day of back-to-back interviews mixing technical questions, mental maths, deal knowledge and "tell me about yourself". The app is built to get you ready for that day by practising, not just reading: you answer, it marks what can be marked, and a mastery dashboard and skill tree show what to work on next.

- **Who it is for:** candidates preparing for investment-banking interviews. The technical modes (accounting, valuation, DCF, LBOs, M&A, deal processes, mental maths) also cover much of what private equity, corporate finance and other finance interviews test.
- **How it works:** offline and private. There is no account, no server and no tracking; your progress stays on your Mac, and you can back it up or delete it at any time. The optional AI features only run when you turn them on with your own provider.
- **Honest marking:** answers the app checks itself (Deal Walks, Three Statements, Valuation Builder, Quick Maths) count for more towards concept mastery than your own flashcard ratings, and a concept only reaches Strong with graded evidence. Paper LBO cases and mock interviews are marked too, but kept separate from mastery.
- **Your content:** the question bank is plain JSON. You can add your own questions and exercises, or generate them with AI, and import them without touching your progress.
- **Status:** an independent project at version 0.2.0 for Apple Silicon Macs. It is not affiliated with any bank, recruiter or interview-prep provider. The content is written for practice and may contain mistakes; check anything important against your own sources.
- **Name:** Superday was called IB Prep until version 0.2.0.

## Download

**[Download Superday 0.2.0 for Apple Silicon (DMG)](https://github.com/RoamingWizards/Superday/releases/download/v0.2.0/Superday-0.2.0-arm64.dmg)** · [Release notes](https://github.com/RoamingWizards/Superday/releases/tag/v0.2.0)

Requires an Apple Silicon Mac (M1 or later) on macOS 13 or newer. Intel Macs are not supported by this build.

![Dashboard with sample study data](docs/screenshots/0.2.0/dashboard.png)

*Screenshots show the app with generated sample progress, not real study history. The AI replies shown are illustrative.*

## Install

1. Open the DMG and drag **Superday** onto the **Applications** shortcut.
2. This release is **not signed or notarised** (see [Status](#status-and-limitations)), so macOS will warn on first launch. Right-click **Superday** in Applications, choose **Open**, then **Open** again. If macOS still blocks it, allow it under System Settings → Privacy & Security.
3. After that it opens like any other app and works offline.

**Upgrading from IB Prep:** Superday was called IB Prep until version 0.2.0. Install Superday, open it to check your progress is there, then delete the old **IB Prep** app from Applications. Your data stays where it was.

## What is in it

The app opens on the Dashboard. The menu on the left switches between modes.

| Mode | What it is for |
| --- | --- |
| **Dashboard** | Shows how practice is going: answer accuracy, concept mastery, answers this week and strong concepts, mastery or accuracy over time, a mastery breakdown, a readiness gauge, results by mode and recommended practice. |
| **Questions** | Technical interview questions as flashcards. Flip the card, then rate yourself Again, Hard, Good or Easy; a simple spaced-repetition schedule decides what returns. Filter by category, subcategory and mastery, and pick a session size. |
| **Scenarios** | The same flashcard flow for longer scenario prompts. |
| **Deal Walks** | Learn the order of a deal: pick a process (M&A sell-side, IPO and more) and answer one multiple-choice question per stage. Answers are checked and saved; unfinished walks resume. |
| **Three Statements** | Edit the income statement, cash flow statement and balance sheet to show how an event flows through all three. Graded against prepared answers, with a step-by-step solution. There is no accounting engine: exercises come entirely from the content files. |
| **Valuation Builder** | Build a valuation process (for example a DCF) by placing steps from a bank, which includes steps that do not belong, and connecting them in order. Graded on the relationships you draw. |
| **Quick Maths** | Mental maths for interviews: arithmetic, percentages, fractions, multiples and enterprise-value bridges, generated locally, plus hand-written finance questions. Untimed or timed, in sets of 5, 10, 20 or 50. A Game tab plays endless quick-fire questions against the clock. |
| **Paper LBO** | A five-minute pen-and-paper buyout generated fresh in Easy, Medium or Hard. Enter eight figures (purchase enterprise value, sponsor equity, exit EBITDA, debt repaid, exit enterprise value, exit equity, money multiple and IRR), each marked with its working. Rounded working is accepted: the money multiple within 0.1x and the IRR within 2.5 points. |
| **Behavioural** | Write and rehearse answers. Provided questions and your own, answer frameworks and checklists, autosaved answers and bullets, a practice timer and Needs work / Ready ratings with reflections. You can export your answers. |
| **Mock Interview** | Four rounds back to back, run like a superday interview: a technical question (3:00), three mental-maths questions (1:30), a Deal Walk question (1:00) and a behavioural question (3:00). The times are a guide and never cut you off. Maths and the deal question are marked; you rate the technical and behavioural answers yourself. With the optional AI assistant, the interviewer can ask a follow-up on your answer and comment on your reply. At the end, the optional AI marker can grade every round and suggest improvements. Interviews resume after a restart and are kept in History. |
| **Skill Tree** | One tree per starting concept, fanned out downwards as icons coloured by mastery. Only concepts you have opened are drawn; Show the whole tree adds the locked ones, greyed out. The tree always fits the window; picking a concept shows just its branch, with its details and practice links. The tree only limits what is drawn: every concept can still be practised from the study modes. |
| **Library** | Search every question, scenario, Deal Walk question, concept and exercise by keyword, and find what you flagged or made notes on. Flag any card or Deal Walk question (the Flag button, or F) and add your own note; flagged cards can be practised as a deck, here or with the "Flagged by you" filter. |
| **History** | Sessions and results for every mode: flashcard sessions and attempts, Deal Walk and multiple-choice results, Three Statements, Valuation Builder, Quick Maths and Paper LBO attempts, Behavioural practice and mock interviews. |

### Teach me and the AI assistant

The AI features are in the desktop app only and are off until you turn them on in **Settings → AI**. You choose the provider (Anthropic, OpenAI, another OpenAI-compatible service, or Ollama running locally), the model and your own API key. The key is encrypted with the macOS Keychain and never included in backups.

- **Teach me:** while an exercise is on screen (except during a mock interview), an ember button sits in the top right corner. Hover over it and it widens to show its label, nudging aside anything in its way. It opens a full-window lesson in which a Socratic tutor explains the ideas behind the exercise, one question at a time, without simply giving you the answer. **Return to problem** (or Esc) takes you back to the exercise exactly as you left it. A lesson lasts while you stay on that exercise and is never saved.
- **Ask AI:** on flashcard answers, Deal Walk feedback, Quick Maths feedback and the Behavioural answer editor, ask a question about what is on screen.
- **Mock interviewer:** after the technical and behavioural rounds, the interviewer can ask a follow-up and comment on your reply.
- **Mock marking:** when a mock is finished, **Mark with AI** grades each round (Strong, Solid, Needs work, Weak, or Not enough to judge), explains why, suggests up to three improvements per round and names the three things to practise next. Spoken answers are not recorded, so it judges the notes you typed. The marking is kept with that interview and shown when you reopen it, but it never changes the interview's own marks.
- **Generate with AI:** Settings → Content can write a content pack on a topic you choose. It goes through the same checks and import preview as a file and is labelled as AI-written.

AI conversations are not saved (mock marking is the one exception, kept with its interview), and nothing the AI says counts towards results or mastery. AI answers can be wrong, so check them against the model answers.

![Teach me lesson](docs/screenshots/0.2.0/teach-me.png)

### Mastery

One documented calculation turns saved results from every mode into a level for each concept: Not studied, Weak, Developing or Strong. Self-rated flashcard evidence counts for less than answers the app graded itself, newer results count for more, and a concept needs graded evidence to reach Strong. Details and constants are in [docs/MASTERY.md](docs/MASTERY.md). Mastery does not change the flashcard schedule.

![Questions: the answer side of a flashcard](docs/screenshots/0.2.0/questions.png)

![Valuation Builder with steps placed on the canvas](docs/screenshots/0.2.0/valuation-builder.png)

![Paper LBO case](docs/screenshots/0.2.0/paper-lbo.png)

![Mock Interview](docs/screenshots/0.2.0/mock-interview.png)

![Skill Tree with the whole tree shown](docs/screenshots/0.2.0/skill-tree.png)

## Content

The app ships with a question bank covering accounting, valuation, DCF, M&A, LBOs, three-statement analysis, quick maths, technical scenarios, deal processes, behavioural questions and other common investment-banking interview topics. It is bundled so a fresh install is ready to use: 355 questions, 43 scenarios, 85 concepts, 84 multiple-choice questions in 14 deal processes, 37 three-statement exercises, 13 valuation exercises, 73 authored quick-maths questions and 63 behavioural questions. The same bank is in the repository as `content-packs/ib-interview-core.json`.

Content is plain JSON in a documented format ([docs/CONTENT_SCHEMA.md](docs/CONTENT_SCHEMA.md), with an [example pack](docs/example-content-pack.json)).

- **Import:** Settings → Content → Import pack. The file is validated first and you see a preview of what will be added or updated. Import only adds or updates items by their stable ID. It never deletes anything and never touches your progress. Imported content is stored separately from progress.
- **Export:** Settings → Content → Export content bank saves everything the app currently holds as a pack.
- **Check a pack from the command line:** `npm run validate-content -- pack.json`.
- The **?** button (bottom right) copies instructions you can paste into a chat assistant of your choice to help prepare a pack. The app only contacts an AI service if you turn on the optional assistant in Settings → AI.

## Keyboard shortcuts and appearance

- **Keybinds** (Settings → Keybinds): every shortcut can be rebound and the choice is saved. Defaults: Space flips a card, 1–4 rate it, Esc collapses the menu; in Deal Walks A–E choose an option and Enter submits or continues; in Behavioural practice N shows or hides your notes, L the checklist and T starts or stops the timer; F flags the question on screen. Shortcuts do not fire while you type in a field, and combinations reserved by macOS or the browser are refused rather than promised.
- **Appearance** (Settings → Appearance): the default Ember theme, six other presets (Emerald, Midnight blue, Violet, Amber, Graphite, Light) or your own background, panel, accent and text colours.
- **Layout:** study pages fit the window and never scroll as a whole; anything longer, such as a long statement or a question list, scrolls inside its own panel. Only the Dashboard, Library, History and Settings scroll as pages.

## Your data, backups and privacy

Everything is stored on your Mac, in the app's own storage (`~/Library/Application Support/IB Prep`, which keeps the app's former name so that updates find your data) as two databases, one for progress and one for imported content, plus a small copy of your theme colours and a file remembering the window position. Nothing is sent anywhere: the desktop app blocks every network request from the page except its own bundled files, and only the React Flow credit link opens in your browser if you click it. The one exception is the optional AI assistant: when you turn it on and use it, the app sends what you asked about to the provider you chose, and nothing else. Replacing the app with a newer version keeps your data; deleting the app does not delete it.

**Settings → Privacy & Data** lets you:

- **Download a backup:** one JSON file with content, progress, History, unfinished drafts, Behavioural answers and settings. Backups are not encrypted.
- **Restore a backup:** the file is checked completely first, you see what will be replaced, and you confirm. If a restore fails, your existing data is kept. This is also how to move data from the browser version to the app.
- **Delete** study history, Behavioural answers or all app data, each with an explanation of what it removes and a confirmation.

![Privacy & Data settings](docs/screenshots/0.2.0/privacy-data.png)

Read the full details in [docs/PRIVACY_AND_DATA.md](docs/PRIVACY_AND_DATA.md). The notice inside the app is a draft: publisher and contact details are marked as missing, and it makes no legal-compliance claims.

## Status and limitations

- **Version 0.2.0** (formerly IB Prep). Apple Silicon only; no Intel or universal build.
- **Unsigned and not notarised.** The build is ad-hoc signed only. Developer ID signing and Apple notarisation are outstanding for a wider public release; until then macOS shows the warning described under Install.
- No automatic updates: install a newer DMG over the old app.
- Native menus and file dialogs follow macOS standards but were not scripted-tested; import, export and backup were verified through the app's own flows.
- Pressing a grade key while the next card is still animating in can be ignored.
- Behavioural answers and ratings are self-assessed; there is no recording, transcription or automated grading of spoken answers.
- AI features need the desktop app, your own provider account and a network connection; in the browser version they are hidden.
- The Privacy notice is a draft pending publisher details.
- Automated tests (`npm test`) cover the main flows in the browser build; the packaged app is checked by hand before each release.

## Development

React, TypeScript, Vite, Tailwind v4 and shadcn/ui; progress in IndexedDB via `idb`; Electron and electron-builder for the Mac app. Developed on Node 24.

```bash
npm install
npm run dev                  # browser dev server
npm run build                # typecheck and production build to dist/
npm run lint
npm test                     # end-to-end tests (first run: npx playwright install chromium)
npm run validate-content -- content-packs/ib-interview-core.json
npm run electron:dev         # build, then run in Electron
npm run electron:dist        # unsigned arm64 .app and DMG in release/
```

Packaging details are in [docs/PACKAGING.md](docs/PACKAGING.md); the current state of every feature is in [PROJECT_STATUS.md](PROJECT_STATUS.md). The `release/` folder is not committed.
