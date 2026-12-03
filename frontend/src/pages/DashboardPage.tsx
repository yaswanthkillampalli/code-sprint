import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  AwardIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  Code2Icon,
  LogOutIcon,
  PlayIcon,
  SearchIcon,
  TargetIcon,
  TrophyIcon,
} from "lucide-react"
import { FullscreenGuard } from "@/components/FullscreenGuard"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useAntiCheat } from "@/hooks/useAntiCheat"
import {
  fetchAllQuestionsOfUsername,
  fetchAssessmentById,
  fetchQuestionsByAssessmentId,
} from "@/lib/api"
import { APP_CONFIG } from "@/lib/config"
import { formatTime, getDifficultyBadgeVariant } from "@/lib/format"
import type { DashboardProblem } from "@/types/assessment"
import { cn } from "cn"

export default function DashboardPage() {
  const navigate = useNavigate()
  const [problems, setProblems] = useState<DashboardProblem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { isFullscreen, enforceFullscreen, tabSwitchCount } = useAntiCheat()
  const prevCountRef = useRef(tabSwitchCount)

  const [timeLeft, setTimeLeft] = useState(7200)
  const [totalDuration, setTotalDuration] = useState(7200)
  const [assessmentEndMs, setAssessmentEndMs] = useState<number | null>(null)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [userName, setUserName] = useState("Student")
  const [rollNo, setRollNo] = useState("")
  const [assessmentTitle, setAssessmentTitle] = useState("Assessment Overview")
  const [statusFilter, setStatusFilter] = useState<"all" | "unsolved" | "solved">("all")
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    if (tabSwitchCount > prevCountRef.current) {
      toast.add({
        id: "tab-switch-warning",
        type: "warning",
        title: "Just a gentle reminder",
        description:
          "Please keep this tab active. Navigating away might interrupt your assessment.",
        actionProps: {
          children: "Got it",
          onClick: () => console.log("User acknowledged warning"),
        },
      })
      prevCountRef.current = tabSwitchCount
    }
  }, [tabSwitchCount])

  useEffect(() => {
    const roll = localStorage.getItem("rollNo") || "N/A"
    const name = localStorage.getItem("userName") || "Student"
    setRollNo(roll)
    setUserName(name)
    setAssessmentTitle(
      localStorage.getItem("assessmentTitle") || "Assessment Overview"
    )

    const loadDashboardData = async () => {
      try {
        if (!localStorage.getItem("token") || !roll || roll === "N/A") {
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
        if (examData.title) {
          setAssessmentTitle(examData.title)
        }
        const serverNowMs = examRes?.serverNow
          ? new Date(examRes.serverNow).getTime()
          : Date.now()
        setServerOffsetMs(serverNowMs - Date.now())

        if (examData.status !== "active") {
          navigate("/")
          return
        }

        const { startTime, durationMinutes } = examData
        if (startTime && durationMinutes) {
          const startMs = new Date(startTime).getTime()
          const durationMs = durationMinutes * 60 * 1000
          const endMs = startMs + durationMs

          if (serverNowMs < startMs) {
            toast.add({
              type: "error",
              title: "Assessment Not Started",
              description:
                "Please wait for the scheduled time to begin the assessment.",
              timeout: 4000,
            })
            setTimeout(() => navigate("/"), 2000)
            return
          }

          if (serverNowMs > endMs) {
            toast.add({
              type: "error",
              title: "Assessment Ended",
              description:
                "The assessment has ended. Review your performance on the leaderboard.",
              timeout: 4000,
            })
            setTimeout(() => navigate("/login"), 2000)
            return
          }

          const remainingSeconds = Math.floor((endMs - serverNowMs) / 1000)
          const totalSeconds = durationMinutes * 60
          setAssessmentEndMs(endMs)
          setTimeLeft(remainingSeconds > 0 ? remainingSeconds : 0)
          setTotalDuration(totalSeconds)
        }

        const [assessmentQuestionsRes, progressRes] = await Promise.all([
          fetchQuestionsByAssessmentId(assessmentId),
          fetchAllQuestionsOfUsername(roll, assessmentId),
        ])

        const assessmentQuestions = assessmentQuestionsRes?.success
          ? assessmentQuestionsRes?.data?.questions || []
          : []

        const progressList = progressRes?.success
          ? progressRes?.data || []
          : []
        const progressById = new Map(
          progressList.map((item) => [String(item.id || item._id), item])
        )

        const mergedQuestions: DashboardProblem[] = assessmentQuestions.map(
          (q) => {
            const qid = String(q._id || q.id || "")
            const progress = progressById.get(qid)
            const total =
              q.hiddenTestCases?.length ?? progress?.testCasesTotal ?? 0
            const passed = progress?.testCasesPassed ?? 0
            const xp = q.points ?? progress?.xp ?? 0

            return {
              ...q,
              id: qid,
              xp,
              testCasesTotal: total,
              testCasesPassed: passed,
              score: progress?.score ?? progress?.bestPoints ?? passed,
            }
          }
        )

        if (assessmentQuestionsRes?.success) {
          setProblems(mergedQuestions)
        } else {
          setProblems([])
        }
      } catch (err) {
        console.error("Dashboard Load Error:", err)
      } finally {
        setIsLoading(false)
      }
    }

    loadDashboardData()
  }, [navigate])

  useEffect(() => {
    if (!assessmentEndMs) return

    const tick = () => {
      const nowMs = Date.now() + serverOffsetMs
      const remainingSeconds = Math.max(
        0,
        Math.floor((assessmentEndMs - nowMs) / 1000)
      )
      setTimeLeft(remainingSeconds)

      if (remainingSeconds <= 0) {
        navigate("/login")
      }
    }

    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [assessmentEndMs, serverOffsetMs, navigate])

  useEffect(() => {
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
        if (examData.title) {
          setAssessmentTitle(examData.title)
        }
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

          if (serverNowMs > endMs) {
            navigate("/login")
          }
        }
      } catch (err) {
        console.error("Dashboard verify error:", err)
      }
    }

    const verifyInterval = setInterval(verifyAssessment, 15000)
    return () => clearInterval(verifyInterval)
  }, [navigate])

  const handleQuit = () => {
    localStorage.clear()
    toast.add({
      type: "success",
      title: "Exam Ended",
      description: "You have exited the assessment.",
      timeout: 2000,
    })
    setTimeout(() => navigate("/login"), 1500)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Spinner className="size-8" />
        <p className="font-semibold text-muted-foreground">
          Loading Assessment...
        </p>
      </div>
    )
  }

  const progressValue =
    totalDuration > 0 ? Math.max(0, (timeLeft / totalDuration) * 100) : 0
  const isLowTime = timeLeft > 0 && timeLeft < 300

  const solvedCount = problems.filter(
    (p) => p.testCasesTotal > 0 && Number(p.testCasesPassed || 0) === p.testCasesTotal
  ).length
  const totalEarnedScore = problems.reduce(
    (sum, p) => sum + Number(p.score || 0),
    0
  )
  const totalMaxXP = problems.reduce((sum, p) => sum + Number(p.xp || 0), 0)
  const totalPassedTC = problems.reduce(
    (sum, p) => sum + Number(p.testCasesPassed || 0),
    0
  )
  const totalAllTC = problems.reduce(
    (sum, p) => sum + Number(p.testCasesTotal || 0),
    0
  )
  const overallProgressPercent =
    totalAllTC > 0 ? Math.round((totalPassedTC / totalAllTC) * 100) : 0

  const filteredProblems = problems.filter((prob) => {
    const safePassed = Number(prob.testCasesPassed || 0)
    const isSolved =
      prob.testCasesTotal > 0 && safePassed === prob.testCasesTotal

    if (statusFilter === "solved" && !isSolved) return false
    if (statusFilter === "unsolved" && isSolved) return false

    const q = searchQuery.trim().toLowerCase()
    if (q && !String(prob.title || "").toLowerCase().includes(q)) return false
    return true
  })

  return (
    <>
      <FullscreenGuard
        isFullscreen={isFullscreen}
        onReturnToFullscreen={enforceFullscreen}
      />

      <div className="flex min-h-screen flex-col bg-background text-foreground">
        {/* TOP NAVBAR */}
        <nav className="flex h-16 w-full items-center justify-between border-b bg-card px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 overflow-hidden rounded border bg-background p-0.5">
              <img
                src={APP_CONFIG.logoUrl}
                alt={APP_CONFIG.logoAlt}
                className="size-full object-contain"
              />
            </div>
            <span className="hidden text-lg font-semibold tracking-tight sm:block">
              {`${APP_CONFIG.appTitle} - ${APP_CONFIG.providerName}`}
            </span>
            <span className="text-lg font-semibold tracking-tight sm:hidden">
              {APP_CONFIG.appTitle}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden flex-col items-end gap-0.5 md:flex">
              <span className="text-sm leading-none font-bold">{userName}</span>
              <span className="font-mono text-xs leading-none text-muted-foreground">
                {rollNo}
              </span>
            </div>
            <Avatar className="size-10 border border-primary/20">
              <AvatarFallback className="bg-primary/10 font-bold text-primary">
                {userName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </div>
        </nav>

        {/* STICKY EXAM TIMER & CONTROLS BAR */}
        <div className="sticky top-0 z-10 w-full border-b bg-background/90 shadow-sm backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2.5">
              <Badge variant="outline" className="hidden gap-1.5 sm:inline-flex">
                <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                LIVE
              </Badge>
              <span className="truncate text-sm font-bold text-foreground sm:text-base">
                {assessmentTitle}
              </span>
            </div>

            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-1.5 shadow-xs transition-colors",
                isLowTime
                  ? "animate-pulse border-destructive/50 bg-destructive/10 text-destructive"
                  : "bg-card"
              )}
            >
              <ClockIcon
                className={cn(
                  "size-4 shrink-0",
                  isLowTime ? "text-destructive" : "text-primary"
                )}
              />
              <div className="flex flex-col">
                <span className="text-[9px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                  Time Remaining
                </span>
                <span className="mt-0.5 font-mono text-lg leading-none font-black tabular-nums sm:text-xl">
                  {formatTime(timeLeft)}
                </span>
              </div>
            </div>

            <Button
              variant="destructive"
              size="sm"
              onClick={handleQuit}
              className="gap-1.5 font-bold"
            >
              <LogOutIcon className="size-4" />
              <span className="hidden sm:inline">Quit Exam</span>
            </Button>
          </div>
        </div>

        {/* TIME PROGRESS BAR */}
        <div className="sticky top-[61px] z-10 w-full shadow-xs" dir="rtl">
          <Progress value={progressValue} className="h-1.5 w-full rounded-none" />
        </div>

        {/* MAIN CONTENT */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 sm:p-6">
          {/* SUMMARY STATS STRIP */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between pt-5 pb-5">
                <div>
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Problems Solved
                  </span>
                  <p className="mt-1 text-2xl font-black tabular-nums">
                    {solvedCount}
                    <span className="text-sm font-semibold text-muted-foreground">
                      {" "}
                      / {problems.length}
                    </span>
                  </p>
                </div>
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2Icon className="size-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between pt-5 pb-5">
                <div>
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Total Score
                  </span>
                  <p className="mt-1 text-2xl font-black text-primary tabular-nums">
                    {totalEarnedScore}
                    <span className="text-sm font-semibold text-muted-foreground">
                      {" "}
                      / {totalMaxXP} XP
                    </span>
                  </p>
                </div>
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <TrophyIcon className="size-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between pt-5 pb-5">
                <div>
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Testcases Passed
                  </span>
                  <p className="mt-1 text-2xl font-black tabular-nums">
                    {totalPassedTC}
                    <span className="text-sm font-semibold text-muted-foreground">
                      {" "}
                      / {totalAllTC}
                    </span>
                  </p>
                </div>
                <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <TargetIcon className="size-5" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col justify-between gap-2.5 pt-5 pb-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    Completion
                  </span>
                  <span className="font-mono text-sm font-black text-primary tabular-nums">
                    {overallProgressPercent}%
                  </span>
                </div>
                <Progress value={overallProgressPercent} className="h-2.5" />
              </CardContent>
            </Card>
          </div>

          {/* FILTER & SEARCH BAR */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as "all" | "unsolved" | "solved")
              }
            >
              <TabsList>
                <TabsTrigger value="all" className="font-semibold">
                  All ({problems.length})
                </TabsTrigger>
                <TabsTrigger value="unsolved" className="font-semibold">
                  Unsolved ({problems.length - solvedCount})
                </TabsTrigger>
                <TabsTrigger value="solved" className="font-semibold">
                  Solved ({solvedCount})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:w-72">
              <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search problems..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* PROBLEM CARDS LIST */}
          <div className="flex flex-col gap-3">
            {filteredProblems.length === 0 ? (
              <Card className="border-dashed py-12 text-center">
                <CardContent className="flex flex-col items-center gap-2">
                  <Code2Icon className="size-8 text-muted-foreground/60" />
                  <p className="font-bold">No matching problems</p>
                  <p className="text-sm text-muted-foreground">
                    Try clearing your filter or search query.
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredProblems.map((prob, index) => {
                const questionId = prob._id || prob.id || ""
                const totalTC = prob.testCasesTotal || 1
                const safePassed = Number(prob.testCasesPassed || 0)
                const testCasePercent = Math.max(
                  0,
                  Math.min(100, (safePassed / totalTC) * 100)
                )
                const isSolved =
                  prob.testCasesTotal > 0 && safePassed === prob.testCasesTotal
                const isInProgress = !isSolved && safePassed > 0

                return (
                  <Card
                    key={questionId || prob.title}
                    className={cn(
                      "transition-all hover:shadow-md",
                      isSolved && "border-l-4 border-l-emerald-500"
                    )}
                  >
                    <CardContent className="grid grid-cols-1 items-center gap-4 py-5 md:grid-cols-12">
                      {/* Problem Title + Number + Difficulty */}
                      <div className="flex items-center gap-4 md:col-span-5">
                        <div
                          className={cn(
                            "flex size-11 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-black",
                            isSolved
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : isInProgress
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground"
                          )}
                        >
                          {isSolved ? (
                            <CheckCircle2Icon className="size-5" />
                          ) : (
                            String(index + 1).padStart(2, "0")
                          )}
                        </div>

                        <div className="flex min-w-0 flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-muted-foreground">
                              PROB-{String(questionId || "NA").slice(-4).toUpperCase()}
                            </span>
                            {prob.difficulty && (
                              <Badge
                                variant={getDifficultyBadgeVariant(prob.difficulty)}
                                className="h-5 px-2 text-[10px] font-bold"
                              >
                                {prob.difficulty}
                              </Badge>
                            )}
                          </div>
                          <h3 className="truncate text-base leading-tight font-bold sm:text-lg">
                            {prob.title}
                          </h3>
                        </div>
                      </div>

                      {/* XP */}
                      <div className="flex items-center justify-between md:col-span-2 md:justify-center">
                        <span className="text-sm text-muted-foreground md:hidden">
                          Max Points:
                        </span>
                        <Badge variant="secondary" className="gap-1 font-bold">
                          <AwardIcon className="size-3.5 text-amber-500" />
                          {prob.xp} XP
                        </Badge>
                      </div>

                      {/* Testcases Passed */}
                      <div className="flex flex-col items-center justify-center gap-1.5 md:col-span-2">
                        <div className="flex items-baseline gap-1">
                          <span
                            className={cn(
                              "text-lg font-black tabular-nums",
                              isSolved && "text-emerald-600 dark:text-emerald-400"
                            )}
                          >
                            {safePassed}
                          </span>
                          <span className="text-xs font-semibold text-muted-foreground">
                            / {prob.testCasesTotal} cases
                          </span>
                        </div>
                        <Progress
                          value={testCasePercent}
                          className="h-2 w-full max-w-[140px]"
                        />
                      </div>

                      {/* Score Earned */}
                      <div className="flex flex-col items-center justify-center border-t pt-3 md:col-span-1 md:border-t-0 md:pt-0">
                        <span className="text-xl font-black tabular-nums">
                          {prob.score || 0}
                        </span>
                        <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                          Score
                        </span>
                      </div>

                      {/* Action Button */}
                      <div className="flex justify-center md:col-span-2 md:justify-end">
                        <Button
                          render={<Link to={`/editor/${questionId}`} />}
                          nativeButton={false}
                          variant={isSolved ? "secondary" : "default"}
                          className={cn(
                            "w-full font-bold md:w-auto",
                            isSolved &&
                              "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                          )}
                        >
                          {isSolved ? (
                            <>
                              <CheckCircle2Icon data-icon="inline-start" />
                              Solved
                            </>
                          ) : isInProgress ? (
                            <>
                              <PlayIcon data-icon="inline-start" />
                              Continue
                            </>
                          ) : (
                            <>
                              Solve
                              <ChevronRightIcon data-icon="inline-end" />
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </div>
        </main>
      </div>
    </>
  )
}
