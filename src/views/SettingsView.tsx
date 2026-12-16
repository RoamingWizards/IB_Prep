import { useEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import { AiSettings } from "@/components/ai/AiSettings"
import { AppearanceSettings } from "@/components/AppearanceSettings"
import { ContentSettings } from "@/components/ContentSettings"
import { PrivacyData } from "@/components/PrivacyData"
import { PrivacyNotice } from "@/components/PrivacyNotice"
import { GlowButton, Panel } from "@/components/kit"
import { ACTIONS, DEFAULT_BINDINGS, eventToCombo, isMac, type ActionDef } from "@/lib/keybinds"
import { useKeybinds } from "@/lib/keybindsContext"
import { cn } from "@/lib/utils"

function KeybindRow({ action }: { action: ActionDef }) {
  const { label, setBinding, clearBinding, setRecording } = useKeybinds()
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const suppressKeyUp = useRef<string | null>(null)
  const current = label(action.id)

  // While recording: every key is captured here and none reach the study shortcuts.
  useEffect(() => {
    if (!active) return
    setRecording(true)

    function onKeyDown(e: KeyboardEvent) {
      // Plain Tab keeps moving focus (which also cancels recording).
      if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      const combo = eventToCombo(e)
      if (!combo) return // only modifiers held so far
      const result = setBinding(action.id, combo)
      if (result.ok) {
        suppressKeyUp.current = e.code // stop the key's release from re-activating the field
        setError(null)
        setActive(false)
      } else {
        setError(result.reason)
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("keyup", onKeyUp, true)
    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
      window.removeEventListener("keyup", onKeyUp, true)
      setRecording(false)
    }
  }, [active, action.id, setBinding, setRecording])

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-medium">{action.label}</p>
          <p className="text-sm text-muted-foreground">{action.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={`Shortcut for ${action.label}: ${current ?? "not set"}. Activate to record a new one.`}
            data-testid={`keybind-${action.id}`}
            onClick={() => {
              setError(null)
              setActive(true)
            }}
            onKeyUp={(e) => {
              // The release of the key just assigned must not re-open recording.
              if (suppressKeyUp.current === e.code) {
                e.preventDefault()
                suppressKeyUp.current = null
              }
            }}
            onBlur={() => {
              setActive(false)
              setError(null)
            }}
            className={cn(
              "h-10 min-w-40 rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-4 text-sm transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring",
              active && "border-primary bg-[var(--inset)] text-foreground",
              !active && !current && "text-muted-foreground",
            )}
          >
            {active ? "Press keys…" : (current ?? "Not set")}
          </button>
          <GlowButton className="size-10" aria-label={`Clear shortcut for ${action.label}`} disabled={!current} onClick={() => clearBinding(action.id)} onMouseUp={(e) => e.currentTarget.blur()}>
            <X className="size-4" aria-hidden />
          </GlowButton>
        </div>
      </div>
      {active && !error && <p className="mt-2 text-sm text-muted-foreground">Press the combination you want. Click elsewhere to cancel.</p>}
      {error && (
        <p role="alert" data-testid={`keybind-error-${action.id}`} className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}

const SECTIONS = [
  ["Appearance", "appearance-settings"],
  ["Keybinds", "keybinds"],
  ["Content", "content-settings"],
  ["AI", "ai-settings"],
  ["Privacy & Data", "privacy-data"],
  ["Privacy notice", "privacy-notice"],
] as const
type SectionId = (typeof SECTIONS)[number][1]

export function SettingsView() {
  const [section, setSection] = useState<SectionId>("appearance-settings")
  const { bindings, resetDefaults } = useKeybinds()
  const isDefault = ACTIONS.every((a) => bindings[a.id] === DEFAULT_BINDINGS[a.id])

  return (
    <div
      className="w-full space-y-6"
      // A link to another section (for example "#privacy-notice") switches to that section's tab.
      onClickCapture={(e) => {
        const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
        const id = link?.getAttribute("href")?.slice(1)
        if (id && SECTIONS.some(([, s]) => s === id)) {
          e.preventDefault()
          setSection(id as SectionId)
        }
      }}
    >
      <h1 className="page-title">Settings</h1>
      <nav aria-label="Settings sections" className="flex flex-wrap gap-x-6 border-b border-[var(--hairline)] text-sm" data-testid="settings-nav">
        {SECTIONS.map(([label, id]) => (
          <button
            key={id}
            type="button"
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
            onMouseUp={(e) => e.currentTarget.blur()}
            className={cn(
              "-mb-px border-b-2 py-2.5 transition-colors outline-none focus-visible:text-foreground",
              section === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      {section === "appearance-settings" && <AppearanceSettings />}

      {section === "keybinds" && (
        <Panel className="p-6" id="keybinds">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">Keybinds</h2>
              <p className="mt-1 text-sm text-muted-foreground">Click a shortcut, then press the keys you want to use. Modifier keys work too.</p>
            </div>
            <GlowButton className="h-10 px-4 text-sm" disabled={isDefault} onClick={resetDefaults} onMouseUp={(e) => e.currentTarget.blur()}>
              Restore defaults
            </GlowButton>
          </div>

          <ul className="mt-4 divide-y divide-[var(--hairline)]">
            {ACTIONS.map((a) => (
              <KeybindRow key={a.id} action={a} />
            ))}
          </ul>

          <p className="mt-4 border-t border-[var(--hairline)] pt-4 text-sm text-muted-foreground">
            {isMac ? "macOS and the browser" : "The browser and operating system"} handle some combinations before this app sees them, such as{" "}
            {isMac ? "⌘Q, ⌘W, ⌘T, ⌘Tab and ⌘Space" : "Ctrl+W, Ctrl+T, Alt+F4 and Alt+Tab"}. Those can't be assigned, and the app will say so. Shortcuts don't run while you type in a text field or
            record a new one.
          </p>
        </Panel>
      )}

      {section === "content-settings" && <ContentSettings />}

      {section === "ai-settings" && <AiSettings />}

      {section === "privacy-data" && <PrivacyData />}

      {section === "privacy-notice" && <PrivacyNotice />}
    </div>
  )
}
