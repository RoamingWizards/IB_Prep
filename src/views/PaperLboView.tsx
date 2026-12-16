import { useState } from "react"
import { PaperLbo } from "@/components/PaperLbo"

/** Paper LBO: its own page. The title shows on the setup screen; a case in progress fills the page. */
export function PaperLboView() {
  const [running, setRunning] = useState(false)
  return (
    <div className={running ? "h-full w-full" : "flex h-full min-h-0 w-full flex-col gap-8"} data-testid="lbo-view">
      {!running && (
        <div>
          <h1 className="page-title">Paper LBO</h1>
          <p className="mt-1 text-sm text-muted-foreground">The pen-and-paper LBO asked in interviews: a short buyout case to work through in about five minutes, without a calculator.</p>
        </div>
      )}
      <PaperLbo onRunning={setRunning} />
    </div>
  )
}
