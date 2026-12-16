import { Segmented } from "@/components/kit"
import type { Difficulty } from "@/content/types"
import type { Scoreboard } from "@/lib/quickMathGame"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"
import { gbDate } from "@/lib/dates"

const when = gbDate({ day: "numeric", month: "short", year: "numeric" })
const OPTIONS = (["easy", "medium", "hard"] as Difficulty[]).map((d) => ({ id: d, label: DIFFICULTY_LABEL[d] }))

/** The ten best runs for one difficulty at a time. */
export function QuickMathScoreboard({ board, difficulty, onDifficulty }: { board: Scoreboard; difficulty: Difficulty; onDifficulty: (d: Difficulty) => void }) {
  const { runs, played } = board[difficulty]
  return (
    <section data-testid="qm-scoreboard">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3">
        <h2 className="font-display text-2xl font-bold">Scoreboard</h2>
        <Segmented value={difficulty} onChange={onDifficulty} label="Scoreboard difficulty" testId="qm-scoreboard-difficulty" options={OPTIONS} />
      </div>
      {runs.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">No {DIFFICULTY_LABEL[difficulty]} runs yet. Your best ten appear here.</p>
      ) : (
        <>
          <table className="w-full text-base" data-testid="qm-scoreboard-table">
            <thead>
              <tr className="mono-label text-left">
                <th className="w-10 py-2 font-normal">#</th>
                <th className="py-2 text-right font-normal">Points</th>
                <th className="py-2 text-right font-normal">Correct</th>
                <th className="py-2 text-right font-normal">Best streak</th>
                <th className="py-2 pl-6 font-normal">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
              {runs.map((r, i) => (
                <tr key={`${r.at}-${i}`} data-testid="qm-scoreboard-row">
                  <td className="py-2.5 font-mono text-xs text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className={i === 0 ? "py-3 text-right font-display text-2xl font-bold text-primary tabular-nums" : "py-3 text-right font-display text-2xl font-bold tabular-nums"}>{r.score}</td>
                  <td className="py-2.5 text-right tabular-nums">
                    {r.correct}/{r.answered}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{r.bestStreak}</td>
                  <td className="py-2.5 pl-6 text-muted-foreground">{when.format(r.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            {played} {played === 1 ? "run" : "runs"} played on {DIFFICULTY_LABEL[difficulty]}
          </p>
        </>
      )}
    </section>
  )
}
