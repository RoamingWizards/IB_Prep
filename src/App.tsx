import { useEffect, useRef, useState } from "react"
import { BookOpen, BriefcaseBusiness, Calculator, ChartNoAxesCombined, FileSpreadsheet, LayoutDashboard, Library, MessageSquareText, Network, History, ListChecks, Menu, Route, Settings, Workflow } from "lucide-react"
import { HelpButton, ImportHelpPanel } from "@/components/ImportHelp"
import { Logo } from "@/components/Logo"
import { DealWalksView } from "@/views/DealWalksView"
import { StudyView } from "@/views/StudyView"
import { ThreeStatementsView } from "@/views/ThreeStatementsView"
import { ValuationView } from "@/views/ValuationView"
import { QuickMathView } from "@/views/QuickMathView"
import { BehaviouralView } from "@/views/BehaviouralView"
import { LibraryView } from "@/views/LibraryView"
import { MockInterviewView } from "@/views/MockInterviewView"
import { PaperLboView } from "@/views/PaperLboView"
import { DashboardView } from "@/views/DashboardView"
import type { PracticeTarget } from "@/lib/conceptTargets"
import { presetFor, type Preset } from "@/lib/navigation"
import { SkillTreeView } from "@/views/SkillTreeView"
import { HistoryView } from "@/views/HistoryView"
import { SettingsView } from "@/views/SettingsView"
import { useShortcutHandlers } from "@/lib/keybindsContext"
import { getMeta, setMeta } from "@/lib/db"
import { cn } from "@/lib/utils"

/** The only pages that may scroll as a whole. Every other page fits the window and scrolls inside its own panels. */
const SCROLLING_PAGES: ReadonlySet<string> = new Set(["dashboard", "library", "history", "settings"])

type Tab = "questions" | "scenarios" | "deals" | "statements" | "valuation" | "quickMath" | "lbo" | "behavioural" | "mock" | "dashboard" | "skillTree" | "library" | "history" | "settings"

const NAV: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "questions", label: "Questions", icon: BookOpen },
  { id: "scenarios", label: "Scenarios", icon: ListChecks },
  { id: "deals", label: "Deal Walks", icon: Route },
  { id: "statements", label: "Three Statements", icon: FileSpreadsheet },
  { id: "valuation", label: "Valuation Builder", icon: Workflow },
  { id: "quickMath", label: "Quick Maths", icon: Calculator },
  { id: "lbo", label: "Paper LBO", icon: ChartNoAxesCombined },
  { id: "behavioural", label: "Behavioural", icon: MessageSquareText },
  { id: "mock", label: "Mock Interview", icon: BriefcaseBusiness },
  { id: "skillTree", label: "Skill Tree", icon: Network },
  { id: "library", label: "Library", icon: Library },
  { id: "history", label: "History", icon: History },
]
const SETTINGS: (typeof NAV)[number] = { id: "settings", label: "Settings", icon: Settings }
/** Where each page sits in the menu, top to bottom: a page change slides in the direction of travel. */
const ORDER: Tab[] = [...NAV.map((n) => n.id), "settings"]

const LEAVE_MS = 150

export default function App() {
  // The app always opens on the dashboard.
  const [tab, setTab] = useState<Tab>("dashboard")
  const [menuOpen, setMenuOpen] = useState(true)
  const [ready, setReady] = useState(false)

  // Reopen with the menu as the user left it.
  useEffect(() => {
    getMeta<boolean>("menuOpen")
      .then((open) => {
        if (typeof open === "boolean") setMenuOpen(open)
      })
      .finally(() => setReady(true))
  }, [])

  // Changing page: the old page slides away and the new one slides in from where it sits in the menu, so going down
  // the menu (Dashboard to Valuation Builder) moves down through the pages. Reduced motion gets a short fade.
  const [motion, setMotion] = useState<{ phase: "leave" | "enter"; dir: "down" | "up"; to: Tab } | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const leaveTimer = useRef(0)
  function select(t: Tab) {
    const from = motion?.phase === "leave" ? motion.to : tab
    if (t === from) return
    const dir = ORDER.indexOf(t) > ORDER.indexOf(from) ? "down" : "up"
    window.clearTimeout(leaveTimer.current)
    setMotion({ phase: "leave", dir, to: t })
    leaveTimer.current = window.setTimeout(() => {
      setTab(t)
      mainRef.current?.scrollTo({ top: 0 })
      setMotion({ phase: "enter", dir, to: t })
    }, LEAVE_MS)
  }
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  // Open a practice target from the dashboard: preselect its topic, switch mode, then highlight the exercise.
  const [focusId, setFocusId] = useState<string | null>(null)
  // The preselected topic is passed to the screen for this visit only and never saved.
  const [preset, setPreset] = useState<Preset | null>(null)
  const [behaviouralFocus, setBehaviouralFocus] = useState<string | null>(null)
  function openTarget(target: PracticeTarget) {
    setPreset(presetFor(target))
    select(target.mode)
    // Behavioural opens the question itself; the other modes highlight it in their list.
    setFocusId(target.mode === "behavioural" ? null : (target.id ?? null))
    setBehaviouralFocus(target.mode === "behavioural" ? (target.id ?? null) : null)
    // The screen takes the preset on its first render; drop it soon after so a later visit starts from saved choices.
    window.setTimeout(() => setPreset(null), 500)
  }
  useEffect(() => {
    if (!focusId) return
    let frame = 0
    let tries = 0
    let clear = 0
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-exercise-id="${focusId}"], [data-process-id="${focusId}"]`)
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "auto" })
        el.dataset.focus = "true"
        clear = window.setTimeout(() => delete el.dataset.focus, 3000)
        setFocusId(null)
      } else if (++tries < 60) frame = requestAnimationFrame(find)
    }
    frame = requestAnimationFrame(find)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(clear)
    }
  }, [focusId, tab])

  function toggleMenu(open: boolean) {
    setMenuOpen(open)
    void setMeta("menuOpen", open)
  }

  const [helpOpen, setHelpOpen] = useState(false)
  // Escape closes the help panel first; only with it closed does it collapse the menu.
  useShortcutHandlers({ collapseMenu: () => (helpOpen ? setHelpOpen(false) : toggleMenu(false)) })

  return (
    <div className="h-screen overflow-hidden">
      {/* The menu: a full-height table of buttons, one row per page, rows sharing the window's height and divided by
          hairlines. Settings is the last row. Collapsed, the same rows show only their icons. */}
      <aside
        id="mode-menu"
        className={cn(
          "fixed inset-y-0 left-0 z-30 flex flex-col border-r border-[var(--hairline)] bg-[var(--sidebar)] transition-[width] duration-200 motion-reduce:transition-none",
          menuOpen ? "w-56" : "w-14",
        )}
      >
        <div className={cn("flex h-14 shrink-0 items-center border-b border-[var(--hairline)]", menuOpen ? "justify-between pr-2 pl-4" : "justify-center")}>
          {menuOpen && (
            <span className="flex items-center gap-2.5">
              <Logo className="size-7 shrink-0" />
              <span className="font-display text-[0.9375rem] font-bold tracking-tight">Superday</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleMenu(!menuOpen)}
            onMouseUp={(e) => e.currentTarget.blur()}
            aria-label={menuOpen ? "Collapse menu" : "Expand menu"}
            aria-expanded={menuOpen}
            aria-controls="mode-options"
            className="flex size-10 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors outline-none hover:bg-[var(--inset)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Menu className="size-5" aria-hidden />
          </button>
        </div>
        <nav id="mode-options" aria-label="Modes" className="flex min-h-0 flex-1 flex-col">
          {[...NAV, SETTINGS].map(({ id, label, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPreset(null) // choosing a page from the menu always uses the saved choices
                  setBehaviouralFocus(null)
                  select(id)
                }}
                // After a mouse click, hand the keyboard back to the shortcuts (Space flips the card).
                onMouseUp={(e) => e.currentTarget.blur()}
                aria-current={active ? "page" : undefined}
                aria-label={menuOpen ? undefined : label}
                title={menuOpen ? undefined : label}
                data-testid={id === "settings" ? "settings-button" : undefined}
                className={cn(
                  "relative flex min-h-9 flex-1 items-center gap-3 border-b border-[var(--hairline)] text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none last:border-b-0 hover:bg-[var(--inset)] hover:text-foreground focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  menuOpen ? "px-4" : "justify-center",
                  active && "bg-[var(--inset)] font-medium text-foreground before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-primary",
                )}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden />
                {menuOpen && label}
              </button>
            )
          })}
        </nav>
      </aside>

      <HelpButton open={helpOpen} onToggle={() => setHelpOpen((v) => !v)} />
      {helpOpen && <ImportHelpPanel onClose={() => setHelpOpen(false)} />}

      <main
        ref={mainRef}
        className={cn(
          "h-full overflow-x-hidden overflow-y-auto pt-6 pr-[4.25rem] pb-6 transition-[padding] duration-200 motion-reduce:transition-none",
          menuOpen ? "pl-[16rem]" : "pl-[5.5rem]",
        )}
      >
        {/* Study pages fill the window exactly and scroll only inside their own panels; only the reading pages scroll. */}
        <div
          key={tab}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && motion?.phase === "enter") setMotion(null)
          }}
          className={cn("flex flex-col", motion && `page-${motion.phase}-${motion.dir}`, SCROLLING_PAGES.has(tab) ? "min-h-full" : "h-full")}>
          {ready && tab === "questions" && <StudyView key="question" kind="question" preset={preset?.mode === "questions" ? preset.flashcards : undefined} cardIds={preset?.mode === "questions" ? preset.cardIds : undefined} />}
          {ready && tab === "scenarios" && <StudyView key="scenario" kind="scenario" preset={preset?.mode === "scenarios" ? preset.flashcards : undefined} cardIds={preset?.mode === "scenarios" ? preset.cardIds : undefined} />}
          {ready && tab === "deals" && <DealWalksView focusId={focusId} />}
          {ready && tab === "statements" && <ThreeStatementsView focusId={focusId} />}
          {ready && tab === "valuation" && <ValuationView focusId={focusId} />}
          {ready && tab === "quickMath" && <QuickMathView presetCategory={preset?.mode === "quickMath" ? preset.quickMathCategory : undefined} />}
          {ready && tab === "dashboard" && <DashboardView onOpen={openTarget} />}
          {ready && tab === "behavioural" && <BehaviouralView focusId={behaviouralFocus} />}
          {ready && tab === "lbo" && <PaperLboView />}
          {ready && tab === "mock" && <MockInterviewView />}
          {ready && tab === "library" && <LibraryView onOpen={openTarget} />}
          {ready && tab === "skillTree" && <SkillTreeView onOpen={openTarget} />}
          {ready && tab === "history" && <HistoryView />}
          {ready && tab === "settings" && <SettingsView />}
        </div>
      </main>
    </div>
  )
}
