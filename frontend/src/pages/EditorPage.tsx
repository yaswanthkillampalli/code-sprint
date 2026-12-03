import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import Editor from "@monaco-editor/react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  AwardIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  Code2Icon,
  CopyIcon,
  FileTextIcon,
  GripHorizontalIcon,
  GripVerticalIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  TargetIcon,
  TerminalIcon,
  XIcon,
} from "lucide-react"
import { FullscreenGuard } from "@/components/FullscreenGuard"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useAntiCheat } from "@/hooks/useAntiCheat"
import {
  fetchAssessmentById,
  fetchQuestionById,
  fetchQuestionsByAssessmentId,
  submitUserCode,
} from "@/lib/api"
import { formatTime, getDifficultyBadgeVariant } from "@/lib/format"
import type {
  Question,
  SubmissionResult,
  SupportedLanguage,
} from "@/types/assessment"
import { cn } from "cn"

const LANGUAGE_ITEMS: { label: string; value: SupportedLanguage }[] = [
  { label: "C++ (g++)", value: "cpp" },
  { label: "Python 3", value: "python" },
  { label: "Java (OpenJDK)", value: "java" },
]

export default function EditorPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const [problem, setProblem] = useState<Question | null>(null)
  const [language, setLanguage] = useState<SupportedLanguage>("cpp")
  const [code, setCode] = useState("// Loading template...")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState("testcases")
  const [testResults, setTestResults] = useState<SubmissionResult | null>(null)
  const [executionError, setExecutionError] = useState<string | null>(null)
  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0)
  const [selectedResultIdx, setSelectedResultIdx] = useState(0)
  const [copiedExampleIdx, setCopiedExampleIdx] = useState<number | null>(null)
  const [editorFontSize, setEditorFontSize] = useState(15)

  // Resizable LeetCode-style layout state
  const splitContainerRef = useRef<HTMLDivElement | null>(null)
  const rightPaneRef = useRef<HTMLDivElement | null>(null)
  const [leftPaneWidth, setLeftPaneWidth] = useState(46) // percentage
  const [consoleHeight, setConsoleHeight] = useState(260) // px
  const [isConsoleCollapsed, setIsConsoleCollapsed] = useState(false)
  const [isDraggingSplit, setIsDraggingSplit] = useState<"horizontal" | "vertical" | null>(null)

  const { isFullscreen, enforceFullscreen, tabSwitchCount } = useAntiCheat()
  const { theme } = useTheme()
  const isDarkTheme =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  const prevTabSwitchCountRef = useRef(tabSwitchCount)

  const [timeLeft, setTimeLeft] = useState(0)
  const [assessmentEndMs, setAssessmentEndMs] = useState<number | null>(null)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [isTimerLoaded, setIsTimerLoaded] = useState(false)
  const [timeExpired, setTimeExpired] = useState(false)

  useEffect(() => {
    if (tabSwitchCount > prevTabSwitchCountRef.current) {
      toast.add({
        id: "editor-tab-switch-warning",
        type: "warning",
        title: "Just a gentle reminder",
        description:
          "Please keep this tab active. Navigating away might interrupt your assessment.",
        actionProps: {
          children: "Got it",
          onClick: () => console.log("User acknowledged warning"),
        },
      })
      prevTabSwitchCountRef.current = tabSwitchCount
    }
  }, [tabSwitchCount])

  useEffect(() => {
    const loadEditorData = async () => {
      if (!id) {
        navigate("/dashboard")
        return
      }

      try {
        const token = localStorage.getItem("token")
        const rollNo = localStorage.getItem("rollNo")

        if (!token || !rollNo) {
          navigate("/login")
          return
        }

        const assessmentId = localStorage.getItem("assessmentId")
        if (!assessmentId) {
          navigate("/")
          return
        }

        const examRes = await fetchAssessmentById(assessmentId)
        if (!examRes?.success || !examRes?.data) {
          navigate("/")
          return
        }

        const examData = examRes.data
        const serverNowMs = examRes?.serverNow
          ? new Date(examRes.serverNow).getTime()
          : Date.now()
        setServerOffsetMs(serverNowMs - Date.now())

        if (examData.status !== "active") {
          navigate("/")
          return
        }

        localStorage.setItem("assessmentId", String(assessmentId))
        if (examData.title) {
          localStorage.setItem("assessmentTitle", String(examData.title))
        }
        if (examData.durationMinutes !== undefined) {
          localStorage.setItem(
            "assessmentDurationMinutes",
            String(examData.durationMinutes)
          )
        }
        if (examData.startTime) {
          localStorage.setItem(
            "assessmentStartTime",
            String(examData.startTime)
          )
        }
        localStorage.setItem("assessmentStatus", String(examData.status))
        if (examData.totalQuestions !== undefined) {
          localStorage.setItem(
            "assessmentTotalQuestions",
            String(examData.totalQuestions)
          )
        }

        if (examData.startTime && examData.durationMinutes) {
          const startMs = new Date(examData.startTime).getTime()
          const durationMs = examData.durationMinutes * 60 * 1000
          const endMs = startMs + durationMs
          if (serverNowMs > endMs) {
            navigate("/")
            return
          }

          const remainingSeconds = Math.floor((endMs - serverNowMs) / 1000)
          setAssessmentEndMs(endMs)
          setTimeLeft(remainingSeconds > 0 ? remainingSeconds : 0)
          setIsTimerLoaded(true)
        }

        const assessmentQuestionsRes =
          await fetchQuestionsByAssessmentId(assessmentId)
        const allowedQuestionIds = new Set(
          (assessmentQuestionsRes?.data?.questions || []).map((q) =>
            String(q._id || q.id)
          )
        )

        if (!allowedQuestionIds.has(String(id))) {
          toast.add({
            type: "error",
            title: "Invalid Question",
            description: "This question is not part of the current assessment.",
            timeout: 3000,
          })
          navigate("/dashboard")
          return
        }

        const probRes = await fetchQuestionById(id)
        if (probRes.success && probRes.data) {
          setProblem(probRes.data)
          if (probRes.data.templates?.cpp) {
            setCode(probRes.data.templates.cpp.visibleCode)
          }
        }
      } catch (err) {
        console.error("Failed to load editor data:", err)
      }
    }

    loadEditorData()
  }, [id, navigate])

  useEffect(() => {
    if (!isTimerLoaded || !assessmentEndMs) return

    const tick = () => {
      const nowMs = Date.now() + serverOffsetMs
      const remainingSeconds = Math.max(
        0,
        Math.floor((assessmentEndMs - nowMs) / 1000)
      )
      setTimeLeft(remainingSeconds)

      if (remainingSeconds <= 0 && !timeExpired) {
        setTimeExpired(true)
        toast.add({
          type: "error",
          title: "Time's Up! Exam has ended.",
          description:
            "Your assessment time has expired. Redirecting to login...",
          timeout: 4000,
        })
        setTimeout(() => {
          navigate("/login")
        }, 2000)
      }
    }

    tick()
    const timerId = setInterval(tick, 1000)
    return () => clearInterval(timerId)
  }, [isTimerLoaded, assessmentEndMs, serverOffsetMs, timeExpired, navigate])

  useEffect(() => {
    if (!isTimerLoaded) return

    const assessmentId = localStorage.getItem("assessmentId")
    if (!assessmentId) return

    const verifyAssessment = async () => {
      try {
        const examRes = await fetchAssessmentById(assessmentId)
        if (!examRes?.success || !examRes?.data) {
          navigate("/")
          return
        }

        const examData = examRes.data
        const serverNowMs = examRes?.serverNow
          ? new Date(examRes.serverNow).getTime()
          : Date.now()
        setServerOffsetMs(serverNowMs - Date.now())

        if (examData.status !== "active") {
          navigate("/")
          return
        }

        if (examData.startTime && examData.durationMinutes) {
          const startMs = new Date(examData.startTime).getTime()
          const endMs = startMs + examData.durationMinutes * 60 * 1000
          setAssessmentEndMs(endMs)

          if (serverNowMs > endMs && !timeExpired) {
            setTimeExpired(true)
            navigate("/login")
          }
        }
      } catch (err) {
        console.error("Editor verify error:", err)
      }
    }

    const verifyInterval = setInterval(verifyAssessment, 15000)
    return () => clearInterval(verifyInterval)
  }, [isTimerLoaded, timeExpired, navigate])

  useEffect(() => {
    if (!isDraggingSplit) return

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingSplit === "horizontal" && splitContainerRef.current) {
        const rect = splitContainerRef.current.getBoundingClientRect()
        const rawPct = ((e.clientX - rect.left) / rect.width) * 100
        setLeftPaneWidth(Math.min(72, Math.max(25, rawPct)))
      } else if (isDraggingSplit === "vertical" && rightPaneRef.current) {
        const rect = rightPaneRef.current.getBoundingClientRect()
        const rawHeight = rect.bottom - e.clientY
        const maxHeight = Math.max(220, rect.height * 0.72)
        if (rawHeight < 90) {
          setIsConsoleCollapsed(true)
        } else {
          setIsConsoleCollapsed(false)
          setConsoleHeight(Math.min(maxHeight, Math.max(140, rawHeight)))
        }
      }
    }

    const handleMouseUp = () => {
      setIsDraggingSplit(null)
    }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)
    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [isDraggingSplit])

  const handleCopyExample = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedExampleIdx(idx)
      setTimeout(() => setCopiedExampleIdx(null), 1500)
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  const handleResetCode = () => {
    if (problem?.templates && problem.templates[language]) {
      setCode(problem.templates[language].visibleCode)
      toast.add({
        type: "info",
        title: "Code Reset",
        description: "Restored starter template for this language.",
        timeout: 2000,
      })
    }
  }

  const handleLanguageChange = (nextLang: SupportedLanguage | null) => {
    if (!nextLang) return
    setLanguage(nextLang)
    if (problem?.templates && problem.templates[nextLang]) {
      setCode(problem.templates[nextLang].visibleCode)
    } else {
      setCode("// Template not available for this language")
    }
  }

  const handleRunCode = async (isSubmit = false) => {
    if (!id) return
    setIsSubmitting(true)
    setIsConsoleCollapsed(false)
    setActiveTab("results")
    setTestResults(null)
    setExecutionError(null)
    setSelectedResultIdx(0)

    try {
      const executionType = isSubmit ? "submit" : "run"
      const assessmentId = localStorage.getItem("assessmentId")

      if (!assessmentId) {
        navigate("/")
        return
      }

      if (isSubmit) {
        const liveExamRes = await fetchAssessmentById(assessmentId)
        const liveExamData = liveExamRes?.data

        if (
          !liveExamRes?.success ||
          !liveExamData ||
          liveExamData.status !== "active"
        ) {
          toast.add({
            type: "error",
            title: "Assessment is not active.",
          })
          navigate("/")
          return
        }

        if (liveExamData.startTime && liveExamData.durationMinutes) {
          const liveServerNowMs = liveExamRes?.serverNow
            ? new Date(liveExamRes.serverNow).getTime()
            : Date.now()
          const startMs = new Date(liveExamData.startTime).getTime()
          const endMs = startMs + liveExamData.durationMinutes * 60 * 1000

          if (liveServerNowMs < startMs || liveServerNowMs > endMs) {
            toast.add({
              type: "error",
              title: "Assessment time window has closed.",
            })
            navigate("/")
            return
          }
        }
      }

      const studentRollNo = localStorage.getItem("rollNo")
      if (!studentRollNo) {
        navigate("/login")
        return
      }

      const res = await submitUserCode({
        questionId: id,
        language,
        code,
        type: executionType,
        username: studentRollNo,
      })

      if (res && res.success && res.data) {
        setTestResults(res.data)
        if (isSubmit && (res.data.pointsEarned ?? 0) > 0) {
          toast.add({
            type: "success",
            title: `Awesome! You earned ${res.data.pointsEarned} XP!`,
            description: "Great submission! Keep up the excellent work.",
            timeout: 4000,
          })
        }
      } else {
        const errMsg = res?.error || "Unknown execution error occurred"
        setExecutionError(errMsg)
        toast.add({
          type: "error",
          title: "Execution Failed",
          description: errMsg,
          timeout: 4000,
        })
      }
    } catch {
      const connErr =
        "Failed to connect to the compilation server. Please check your connection and try again."
      setExecutionError(connErr)
      toast.add({
        type: "error",
        title: "Server is not responding",
        description: connErr,
        timeout: 4000,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!problem) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Spinner className="size-8" />
        <p className="font-semibold text-muted-foreground">
          Loading IDE Environment...
        </p>
      </div>
    )
  }

  return (
    <>
      <FullscreenGuard
        isFullscreen={isFullscreen}
        onReturnToFullscreen={enforceFullscreen}
        timeExpired={timeExpired}
      />

      <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
        <nav className="flex h-14 shrink-0 items-center justify-between border-b bg-card px-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              render={<Link to="/dashboard" />}
              nativeButton={false}
              aria-label="Back to dashboard"
            >
              <ArrowLeftIcon />
            </Button>
            <div className="flex items-center gap-2.5">
              <span className="text-base font-bold sm:text-lg">
                {problem.title}
              </span>
              <Badge variant={getDifficultyBadgeVariant(problem.difficulty)}>
                {problem.difficulty}
              </Badge>
            </div>
          </div>

          <div
            className={cn(
              "flex items-center gap-3 rounded-full border px-4 py-1.5 transition-colors",
              timeExpired ? "bg-destructive/15" : "bg-muted"
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full bg-destructive",
                !timeExpired && "animate-pulse"
              )}
            />
            <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              Time Left
            </span>
            <span
              className={cn(
                "font-mono font-bold tabular-nums",
                timeLeft < 300 && "text-destructive"
              )}
            >
              {isTimerLoaded ? formatTime(timeLeft) : "--:--:--"}
            </span>
          </div>
        </nav>

        <div
          ref={splitContainerRef}
          className={cn(
            "flex flex-1 overflow-hidden",
            isDraggingSplit && "select-none"
          )}
        >
          {/* LEFT PANE: Problem Description */}
          <div
            className="flex min-w-[260px] flex-col bg-card"
            style={{ width: `${leftPaneWidth}%` }}
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b bg-muted/40 px-6">
              <div className="flex items-center gap-2 text-sm font-bold">
                <FileTextIcon className="size-4 text-primary" />
                <span>Description</span>
              </div>
              {typeof problem.points === "number" && (
                <Badge variant="secondary" className="gap-1 font-bold">
                  <AwardIcon className="size-3.5 text-amber-500" />
                  {problem.points} XP
                </Badge>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
              {/* Problem Header */}
              <div className="flex flex-col gap-2 border-b pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-black tracking-tight">
                    {problem.title}
                  </h1>
                  <Badge variant={getDifficultyBadgeVariant(problem.difficulty)}>
                    {problem.difficulty}
                  </Badge>
                </div>
              </div>

              {/* Objective / Task Callout */}
              {problem.task && (
                <div className="rounded-xl border border-primary/20 border-l-4 border-l-primary bg-primary/5 p-4">
                  <div className="mb-1.5 flex items-center gap-2 text-xs font-bold tracking-wider text-primary uppercase">
                    <TargetIcon className="size-3.5" />
                    Task Objective
                  </div>
                  <p className="text-sm leading-relaxed font-medium text-foreground">
                    {problem.task}
                  </p>
                </div>
              )}

              {/* Rich Markdown Description */}
              {problem.description && (
                <div className="flex flex-col gap-3 text-sm leading-relaxed text-foreground/90">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => (
                        <h2 className="mt-2 text-base font-bold text-foreground">
                          {children}
                        </h2>
                      ),
                      h2: ({ children }) => (
                        <h3 className="mt-2 text-sm font-bold text-foreground">
                          {children}
                        </h3>
                      ),
                      h3: ({ children }) => (
                        <h4 className="mt-1 text-sm font-semibold text-foreground">
                          {children}
                        </h4>
                      ),
                      p: ({ children }) => (
                        <p className="leading-relaxed">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>
                      ),
                      li: ({ children }) => (
                        <li className="leading-relaxed">{children}</li>
                      ),
                      code: ({ children }) => (
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                          {children}
                        </code>
                      ),
                      pre: ({ children }) => (
                        <pre className="overflow-x-auto rounded-lg border bg-muted/60 p-3 font-mono text-xs">
                          {children}
                        </pre>
                      ),
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-2 border-muted-foreground/40 pl-3 text-muted-foreground italic">
                          {children}
                        </blockquote>
                      ),
                    }}
                  >
                    {problem.description}
                  </ReactMarkdown>
                </div>
              )}

              {/* Examples (LeetCode-style sleek blocks with copy button) */}
              {problem.examples && problem.examples.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Examples
                  </h3>
                  <div className="flex flex-col gap-3.5">
                    {problem.examples.map((ex, index) => (
                      <div
                        key={index}
                        className="rounded-xl border bg-muted/20 p-4 transition-colors hover:bg-muted/30"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-xs font-bold tracking-wide text-foreground uppercase">
                            Example {index + 1}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyExample(ex.input, index)}
                            className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                          >
                            {copiedExampleIdx === index ? (
                              <>
                                <CheckIcon className="size-3 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <CopyIcon className="size-3" />
                                Copy Input
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="flex flex-col gap-2.5 border-l-2 border-primary/35 pl-3.5 font-mono text-xs">
                          <div className="flex flex-col gap-1">
                            <span className="font-sans text-[11px] font-bold text-muted-foreground uppercase">
                              Input
                            </span>
                            <pre className="rounded-md bg-muted/60 p-2.5 whitespace-pre-wrap text-foreground">
                              {ex.input}
                            </pre>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="font-sans text-[11px] font-bold text-muted-foreground uppercase">
                              Output
                            </span>
                            <pre className="rounded-md bg-muted/60 p-2.5 font-bold whitespace-pre-wrap text-foreground">
                              {ex.output}
                            </pre>
                          </div>
                          {ex.explanation && (
                            <div className="flex flex-col gap-1 pt-0.5 font-sans">
                              <span className="text-[11px] font-bold text-muted-foreground uppercase">
                                Explanation
                              </span>
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                {ex.explanation}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Input / Output Format */}
              {(problem.inputFormat || problem.outputFormat) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {problem.inputFormat && (
                    <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3.5">
                      <h3 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Input Format
                      </h3>
                      <p className="text-xs leading-relaxed whitespace-pre-line text-foreground/90">
                        {problem.inputFormat}
                      </p>
                    </div>
                  )}
                  {problem.outputFormat && (
                    <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3.5">
                      <h3 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        Output Format
                      </h3>
                      <p className="text-xs leading-relaxed whitespace-pre-line text-foreground/90">
                        {problem.outputFormat}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Constraints (Clean LeetCode-style box) */}
              {problem.constraints && (
                <div className="flex flex-col gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    <ShieldAlertIcon className="size-3.5 text-amber-500" />
                    Constraints
                  </h3>
                  <div className="rounded-xl border bg-muted/40 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-line text-foreground/90">
                    {problem.constraints}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* HORIZONTAL RESIZE HANDLE */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize problem and editor panels"
            onMouseDown={() => setIsDraggingSplit("horizontal")}
            className={cn(
              "group flex w-2 shrink-0 cursor-col-resize items-center justify-center border-x bg-muted/40 transition-colors hover:bg-primary/20",
              isDraggingSplit === "horizontal" && "bg-primary/30"
            )}
          >
            <GripVerticalIcon className="size-3.5 text-muted-foreground/60 transition-colors group-hover:text-primary" />
          </div>

          {/* RIGHT PANE: Code Editor + Console */}
          <div
            ref={rightPaneRef}
            className="flex min-w-[300px] flex-1 flex-col overflow-hidden bg-background"
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b bg-card px-4">
              <div className="flex items-center gap-2">
                <Code2Icon className="size-4 text-primary" />
                <Select
                  items={LANGUAGE_ITEMS}
                  value={language}
                  onValueChange={(val) =>
                    handleLanguageChange(val as SupportedLanguage | null)
                  }
                >
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {LANGUAGE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleResetCode}
                  title="Reset to starter code"
                  aria-label="Reset to starter code"
                >
                  <RotateCcwIcon className="size-4" />
                </Button>

                <div className="hidden items-center gap-0.5 rounded-lg border bg-muted/40 px-1 py-0.5 sm:flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setEditorFontSize((s) => Math.max(12, s - 1))}
                    title="Decrease font size"
                    aria-label="Decrease font size"
                    className="size-6"
                  >
                    <MinusIcon className="size-3" />
                  </Button>
                  <span className="w-8 text-center font-mono text-[11px] font-bold text-muted-foreground">
                    {editorFontSize}px
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setEditorFontSize((s) => Math.min(22, s + 1))}
                    title="Increase font size"
                    aria-label="Increase font size"
                    className="size-6"
                  >
                    <PlusIcon className="size-3" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleRunCode(false)}
                  disabled={isSubmitting || timeExpired}
                  className="font-bold"
                >
                  {isSubmitting ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <PlayIcon data-icon="inline-start" />
                  )}
                  {isSubmitting ? "Executing..." : "Run"}
                </Button>

                <Button
                  size="sm"
                  onClick={() => handleRunCode(true)}
                  disabled={isSubmitting || timeExpired}
                  className="font-bold"
                >
                  {isSubmitting && <Spinner data-icon="inline-start" />}
                  {isSubmitting ? "Submitting..." : "Submit"}
                </Button>
              </div>
            </div>

            {tabSwitchCount > 0 && (
              <div className="border-b p-3">
                <Alert>
                  <AlertTriangleIcon />
                  <AlertTitle>Tab switch detected</AlertTitle>
                  <AlertDescription>
                    Keep this tab focused for the rest of the assessment.
                    Recorded switches: {tabSwitchCount}.
                  </AlertDescription>
                </Alert>
              </div>
            )}

            {/* MONACO EDITOR */}
            <div
              className={cn(
                "relative min-h-[140px] flex-1",
                isDraggingSplit && "pointer-events-none"
              )}
            >
              <Editor
                height="100%"
                language={language}
                theme={isDarkTheme ? "vs-dark" : "light"}
                value={code}
                onChange={(value) => setCode(value || "")}
                options={{
                  minimap: { enabled: false },
                  fontSize: editorFontSize,
                  fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
                  lineHeight: 24,
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  folding: true,
                  readOnly: timeExpired,
                }}
              />
            </div>

            {/* VERTICAL RESIZE HANDLE */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize editor and console panels"
              onMouseDown={() => setIsDraggingSplit("vertical")}
              className={cn(
                "group flex h-2 shrink-0 cursor-row-resize items-center justify-center border-y bg-muted/40 transition-colors hover:bg-primary/20",
                isDraggingSplit === "vertical" && "bg-primary/30"
              )}
            >
              <GripHorizontalIcon className="size-3.5 text-muted-foreground/60 transition-colors group-hover:text-primary" />
            </div>

            {/* LEETCODE-STYLE CONSOLE: TESTCASES & EXECUTION RESULT */}
            <Tabs
              value={activeTab}
              onValueChange={(val) => {
                setActiveTab(val)
                if (isConsoleCollapsed) setIsConsoleCollapsed(false)
              }}
              className="flex shrink-0 flex-col gap-0 bg-card"
              style={{ height: isConsoleCollapsed ? "44px" : `${consoleHeight}px` }}
            >
              <div className="flex h-11 shrink-0 items-center justify-between border-b bg-muted/40 px-4">
                <TabsList>
                  <TabsTrigger value="testcases">Sample Testcases</TabsTrigger>
                  <TabsTrigger value="results" className="gap-1.5">
                    <span>Execution Result</span>
                    {testResults && (
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          testResults.passed === testResults.total
                            ? "bg-emerald-500"
                            : "bg-destructive"
                        )}
                      />
                    )}
                    {!testResults && executionError && (
                      <span className="size-2 rounded-full bg-destructive" />
                    )}
                  </TabsTrigger>
                </TabsList>

                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setIsConsoleCollapsed((prev) => !prev)}
                  title={isConsoleCollapsed ? "Expand console" : "Collapse console"}
                  aria-label={isConsoleCollapsed ? "Expand console" : "Collapse console"}
                >
                  {isConsoleCollapsed ? (
                    <ChevronUpIcon className="size-4" />
                  ) : (
                    <ChevronDownIcon className="size-4" />
                  )}
                </Button>
              </div>

              {!isConsoleCollapsed && (
                <>
                  <TabsContent
                    value="testcases"
                    className="flex-1 overflow-y-auto p-4"
                  >
                    {(!problem.examples || problem.examples.length === 0) ? (
                      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        No sample testcases available.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {problem.examples.map((_, idx) => (
                            <Button
                              key={idx}
                              type="button"
                              size="sm"
                              variant={selectedSampleIdx === idx ? "default" : "outline"}
                              onClick={() => setSelectedSampleIdx(idx)}
                              className="h-7 px-3 text-xs font-bold"
                            >
                              Case {idx + 1}
                            </Button>
                          ))}
                        </div>

                        {(() => {
                          const tc =
                            problem.examples[selectedSampleIdx] ||
                            problem.examples[0]
                          if (!tc) return null
                          return (
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              <div className="flex flex-col gap-1.5">
                                <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                  Input
                                </span>
                                <pre className="rounded-lg border bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap">
                                  {tc.input}
                                </pre>
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                  Expected Output
                                </span>
                                <pre className="rounded-lg border bg-muted/50 p-3 font-mono text-xs font-semibold whitespace-pre-wrap">
                                  {tc.output}
                                </pre>
                              </div>
                            </div>
                          )
                        })()}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent
                    value="results"
                    className="flex-1 overflow-y-auto p-4"
                  >
                    {isSubmitting && (
                      <div className="flex h-full flex-col items-center justify-center gap-3 text-primary">
                        <Spinner className="size-6" />
                        <span className="text-sm font-bold">
                          Compiling and Executing...
                        </span>
                      </div>
                    )}

                    {!isSubmitting && executionError && (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="destructive">Execution Error</Badge>
                        </div>
                        <div className="overflow-hidden rounded-lg border border-red-500/30 bg-zinc-950 text-red-300 shadow-inner">
                          <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-950/40 px-3.5 py-2 text-xs font-bold text-red-400">
                            <TerminalIcon className="size-3.5" />
                            <span>Error Output</span>
                          </div>
                          <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {executionError}
                          </pre>
                        </div>
                      </div>
                    )}

                    {!isSubmitting && !executionError && !testResults && (
                      <div className="flex h-full items-center justify-center text-sm font-semibold text-muted-foreground">
                        Run your code to display output here.
                      </div>
                    )}

                    {!isSubmitting && !executionError && testResults && (
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <Badge
                              variant={
                                testResults.passed === testResults.total
                                  ? "default"
                                  : "destructive"
                              }
                            >
                              {testResults.passed === testResults.total
                                ? "Accepted"
                                : "Wrong Answer"}
                            </Badge>
                            <span className="text-sm font-semibold text-muted-foreground">
                              {testResults.passed}/{testResults.total} testcases
                              passed
                            </span>
                          </div>
                          {typeof testResults.pointsEarned === "number" && (
                            <Badge variant="secondary" className="font-bold">
                              +{testResults.pointsEarned} XP
                            </Badge>
                          )}
                        </div>

                        {(!testResults.cases || testResults.cases.length === 0) && (
                          <Alert>
                            <AlertDescription>
                              Hidden test cases were evaluated for this submission.
                              Case-level details are not shown.
                            </AlertDescription>
                          </Alert>
                        )}

                        {testResults.cases && testResults.cases.length > 0 && (
                          <div className="flex flex-col gap-4">
                            {/* Case selector pills */}
                            <div className="flex flex-wrap items-center gap-2">
                              {testResults.cases.map((tc, idx) => (
                                <Button
                                  key={tc.id}
                                  type="button"
                                  size="sm"
                                  variant={
                                    selectedResultIdx === idx ? "default" : "outline"
                                  }
                                  onClick={() => setSelectedResultIdx(idx)}
                                  className="h-7 gap-1.5 px-3 text-xs font-bold"
                                >
                                  {tc.passed ? (
                                    <CheckIcon className="size-3.5 text-emerald-500" />
                                  ) : (
                                    <XIcon className="size-3.5 text-red-500" />
                                  )}
                                  Case {tc.id}
                                </Button>
                              ))}
                            </div>

                            {(() => {
                              const tc =
                                testResults.cases[selectedResultIdx] ||
                                testResults.cases[0]
                              if (!tc) return null

                              const isRuntimeOrCompileError =
                                (tc.status?.id !== undefined && tc.status.id > 4) ||
                                (!tc.passed &&
                                  (tc.actual === "Error" ||
                                    /error|exception|traceback|segmentation|killed|timeout/i.test(
                                      tc.actual || ""
                                    )))

                              return (
                                <div className="flex flex-col gap-3">
                                  {tc.status?.description && !tc.passed && (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-bold text-destructive">
                                        Status: {tc.status.description}
                                      </span>
                                    </div>
                                  )}

                                  {isRuntimeOrCompileError ? (
                                    <div className="overflow-hidden rounded-lg border border-red-500/30 bg-zinc-950 text-red-300 shadow-inner">
                                      <div className="flex items-center gap-2 border-b border-red-500/20 bg-red-950/40 px-3.5 py-2 text-xs font-bold text-red-400">
                                        <TerminalIcon className="size-3.5" />
                                        <span>
                                          {tc.status?.description ||
                                            "Runtime / Compilation Error"}
                                        </span>
                                      </div>
                                      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                                        {tc.actual ||
                                          "Execution failed with no stderr output."}
                                      </pre>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                      <div className="flex flex-col gap-1.5">
                                        <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                          Your Output
                                        </span>
                                        <pre
                                          className={cn(
                                            "rounded-lg border p-3 font-mono text-xs whitespace-pre-wrap",
                                            tc.passed
                                              ? "border-emerald-500/30 bg-emerald-500/5"
                                              : "border-red-500/30 bg-red-500/5"
                                          )}
                                        >
                                          {tc.actual}
                                        </pre>
                                      </div>
                                      <div className="flex flex-col gap-1.5">
                                        <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                          Expected Output
                                        </span>
                                        <pre className="rounded-lg border bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap">
                                          {tc.expected}
                                        </pre>
                                      </div>
                                    </div>
                                  )}

                                  {tc.input !== undefined && (
                                    <div className="flex flex-col gap-1.5">
                                      <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        Input
                                      </span>
                                      <pre className="rounded-lg border bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap">
                                        {tc.input}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              )
                            })()}
                          </div>
                        )}
                      </div>
                    )}
                  </TabsContent>
                </>
              )}
            </Tabs>
          </div>
        </div>
      </div>
    </>
  )
}
