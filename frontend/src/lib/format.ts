import type { Difficulty, ExamStatus } from "@/types/assessment"

export function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const h = Math.floor(safeSeconds / 3600)
    .toString()
    .padStart(2, "0")
  const m = Math.floor((safeSeconds % 3600) / 60)
    .toString()
    .padStart(2, "0")
  const s = (safeSeconds % 60).toString().padStart(2, "0")
  return `${h}:${m}:${s}`
}

export function getDifficultyBadgeVariant(
  difficulty?: Difficulty | string
): "secondary" | "outline" | "destructive" {
  if (difficulty === "Easy") return "secondary"
  if (difficulty === "Hard") return "destructive"
  return "outline"
}

export function getExamStatusMeta(status: ExamStatus | string): {
  label: string
  variant: "default" | "secondary" | "outline" | "destructive"
} {
  switch (status) {
    case "waiting":
      return { label: "WAITING FOR HOST", variant: "outline" }
    case "countdown":
      return { label: "STARTING SOON", variant: "secondary" }
    case "active":
      return { label: "READY TO START", variant: "default" }
    case "finished":
      return { label: "ASSESSMENT CLOSED", variant: "secondary" }
    default:
      return { label: "STATUS UNKNOWN", variant: "outline" }
  }
}
