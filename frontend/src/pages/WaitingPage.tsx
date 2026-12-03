import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { LogOutIcon, RefreshCwIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { fetchAssessmentById } from "@/lib/api"
import { APP_CONFIG } from "@/lib/config"
import { getExamStatusMeta } from "@/lib/format"
import type { AssessmentSummary, ExamStatus } from "@/types/assessment"
import { cn } from "cn"

function clearAssessmentContext() {
  localStorage.removeItem("assessmentId")
  localStorage.removeItem("assessmentTitle")
  localStorage.removeItem("assessmentDurationMinutes")
  localStorage.removeItem("assessmentStartTime")
  localStorage.removeItem("assessmentStatus")
  localStorage.removeItem("assessmentTotalQuestions")
}

function syncAssessmentContext(assessment: AssessmentSummary) {
  const assessmentId = assessment.id || assessment._id
  if (assessmentId) localStorage.setItem("assessmentId", String(assessmentId))
  if (assessment.title) {
    localStorage.setItem("assessmentTitle", String(assessment.title))
  }
  if (assessment.durationMinutes !== undefined) {
    localStorage.setItem(
      "assessmentDurationMinutes",
      String(assessment.durationMinutes)
    )
  }
  if (assessment.startTime) {
    localStorage.setItem("assessmentStartTime", String(assessment.startTime))
  }
  if (assessment.totalQuestions !== undefined) {
    localStorage.setItem(
      "assessmentTotalQuestions",
      String(assessment.totalQuestions)
    )
  }
  if (assessment.status) {
    localStorage.setItem("assessmentStatus", String(assessment.status))
  }
}

export default function WaitingPage() {
  const navigate = useNavigate()
  const [examStatus, setExamStatus] = useState<ExamStatus>("waiting")
  const [details, setDetails] = useState<AssessmentSummary | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const canStart = examStatus === "active"
  const statusMeta = getExamStatusMeta(examStatus)

  const handleSignOut = () => {
    localStorage.clear()
    navigate("/login")
  }

  const checkStatus = useCallback(async () => {
    setIsRefreshing(true)
    try {
      const token = localStorage.getItem("token")
      const sessionId = localStorage.getItem("sessionId")
      const rollNo = localStorage.getItem("rollNo")
      const assessmentId = localStorage.getItem("assessmentId")

      if (!token || !sessionId || !rollNo || !assessmentId) {
        localStorage.clear()
        navigate("/login")
        setDetails(null)
        setExamStatus("waiting")
        return
      }

      const res = await fetchAssessmentById(assessmentId)
      if (!res?.success || !res?.data) {
        clearAssessmentContext()
        setDetails(null)
        setExamStatus("waiting")
        return
      }

      syncAssessmentContext(res.data)
      const dataId = res.data.id || res.data._id

      if (!dataId) {
        clearAssessmentContext()
        setDetails(null)
        setExamStatus("waiting")
        return
      }

      setDetails({
        ...res.data,
        id: dataId,
      })
      setExamStatus(res.data.status || "waiting")
    } finally {
      setTimeout(() => setIsRefreshing(false), 500)
    }
  }, [navigate])

  useEffect(() => {
    checkStatus()
  }, [checkStatus])

  const handleStartAssessment = async () => {
    if (examStatus === "active") {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen()
        }
      } catch (err) {
        console.log("Fullscreen request failed, but continuing:", err)
      }
      navigate("/dashboard")
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <nav className="flex h-16 w-full items-center justify-between border-b bg-card px-6">
        <div className="flex items-center gap-3">
          <div className="size-8 overflow-hidden rounded">
            <img
              src={APP_CONFIG.logoUrl}
              alt={APP_CONFIG.logoAlt}
              className="size-full object-contain"
            />
          </div>
          <span className="text-lg font-semibold tracking-tight">
            {`${APP_CONFIG.appTitle} - ${APP_CONFIG.providerName}`}
          </span>
        </div>

        <Button
          variant="destructive"
          size="sm"
          onClick={handleSignOut}
          className="font-semibold"
        >
          <LogOutIcon data-icon="inline-start" />
          Sign out
        </Button>
      </nav>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-1">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Exam Details</CardTitle>
              <CardDescription>
                Live session information for your assigned assessment
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Event Name</span>
                <span className="font-semibold">
                  {details?.title || "Code Sprint"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-semibold">
                  {details?.durationMinutes ?? "--"} Minutes
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Questions</span>
                <span className="font-semibold">
                  {details?.totalQuestions ?? "--"}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Current Status</span>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col items-center gap-5 pt-6 text-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={checkStatus}
                disabled={isRefreshing}
                className="rounded-full"
              >
                <RefreshCwIcon
                  data-icon="inline-start"
                  className={cn(isRefreshing && "animate-spin")}
                />
                {isRefreshing ? "Checking..." : "Refresh Status"}
              </Button>

              <Button
                size="lg"
                onClick={handleStartAssessment}
                disabled={!canStart}
                className="h-12 w-full text-base font-bold"
              >
                {canStart
                  ? "Start Assessment"
                  : examStatus === "finished"
                    ? "Assessment Closed"
                    : "Assessment Locked"}
              </Button>

              {!canStart && (
                <p className="text-xs font-medium text-muted-foreground">
                  {examStatus === "finished"
                    ? "This assessment has ended. Contact the invigilator for the next round."
                    : "Click refresh to check if the invigilator has opened the exam."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-2 lg:h-[calc(100vh-8rem)] lg:overflow-y-auto">
          <CardHeader>
            <CardTitle className="text-2xl">
              Instructions &amp; Guidelines
            </CardTitle>
            <CardDescription>
              Read all rules carefully before starting the assessment.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 text-sm leading-relaxed lg:text-base">
            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Badge variant="secondary">1</Badge>
                Marking System
              </h3>
              <p className="text-muted-foreground">
                Each question is divided into multiple test cases. You will
                receive partial points for every test case your code passes
                successfully. Accuracy is prioritized over speed. A perfect
                score will always rank higher than a faster, imperfect score.
              </p>
            </section>

            <Separator />

            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Badge variant="secondary">2</Badge>
                Execution &amp; Submissions
              </h3>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
                <li>
                  Use the <strong className="text-foreground">&quot;Run&quot;</strong>{" "}
                  button to test your code against the visible sample test
                  cases.
                </li>
                <li>
                  Use the{" "}
                  <strong className="text-foreground">&quot;Submit&quot;</strong>{" "}
                  button to evaluate your code against hidden test cases. Your
                  score will only update upon a successful submit.
                </li>
                <li>
                  To prevent server overload, there is a short cooldown between
                  submissions.
                </li>
              </ul>
            </section>

            <Separator />

            <section className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Badge variant="secondary">3</Badge>
                Session Rules
              </h3>
              <p className="text-muted-foreground">
                Do not share your login credentials. Logging into a second
                device will immediately terminate your active session on the
                first device. Ensure you maintain a stable internet connection.
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
