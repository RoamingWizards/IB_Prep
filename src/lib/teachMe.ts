import { createContext, useContext, useEffect } from "react"
import { useContent } from "@/content/contentContext"
import { describeExercise } from "@/lib/aiPrompts"

export interface TeachSubject {
  /** Shown at the top of the lesson, e.g. the exercise title or topic. */
  title: string
  /** The exercise in plain text, as sent to the tutor. */
  context: string
}

export interface TeachMeApi {
  register: (subject: TeachSubject) => void
  unregister: (subject: TeachSubject) => void
}

export const TeachMeContext = createContext<TeachMeApi | null>(null)

type Parts = [label: string, value: string | undefined | null][]

/**
 * Offers "Teach me" for the exercise on screen while the calling component is mounted. The concepts the
 * exercise tests are added to the context from the content bank. Pass null while there is nothing to teach.
 */
export function useTeachMe(subject: { title: string; parts: Parts; conceptIds?: readonly string[] } | null) {
  const api = useContext(TeachMeContext)
  const { conceptsById } = useContent()
  let title = ""
  let context = ""
  if (subject) {
    const concepts = (subject.conceptIds ?? []).flatMap((id) => {
      const c = conceptsById.get(id)
      return c ? [`- ${c.name}: ${c.summary}`] : []
    })
    title = subject.title
    context = describeExercise([...subject.parts, ["Concepts it tests", concepts.join("\n")]])
  }
  useEffect(() => {
    if (!api || !context) return
    const s = { title, context }
    api.register(s)
    return () => api.unregister(s)
  }, [api, title, context])
}
