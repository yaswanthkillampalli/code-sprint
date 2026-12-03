import { useEffect, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircleIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { loginUser } from "@/lib/api"
import { APP_CONFIG } from "@/lib/config"
import type { AssessmentSummary } from "@/types/assessment"

function clearAssessmentContext() {
  localStorage.removeItem("assessmentId")
  localStorage.removeItem("assessmentTitle")
  localStorage.removeItem("assessmentDurationMinutes")
  localStorage.removeItem("assessmentStartTime")
  localStorage.removeItem("assessmentStatus")
  localStorage.removeItem("assessmentTotalQuestions")
}

function saveAssessmentContextFromLogin(assessment?: AssessmentSummary) {
  if (!assessment) {
    clearAssessmentContext()
    return
  }

  const assessmentId = assessment.id || assessment._id
  if (assessmentId) {
    localStorage.setItem("assessmentId", String(assessmentId))
  }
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
  if (assessment.status) {
    localStorage.setItem("assessmentStatus", String(assessment.status))
  }
  if (assessment.totalQuestions !== undefined) {
    localStorage.setItem(
      "assessmentTotalQuestions",
      String(assessment.totalQuestions)
    )
  }
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [rollNo, setRollNo] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    clearAssessmentContext()
  }, [])

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const cleanRoll = rollNo.trim()
      const cleanPass = password.trim()
      const res = await loginUser(cleanRoll, cleanPass)

      if (res && res.success && res.user) {
        localStorage.setItem("sessionId", res.user.sessionId)
        localStorage.setItem("userName", res.user.fullName)
        localStorage.setItem("rollNo", res.user.username)
        saveAssessmentContextFromLogin(res.assessment)
        navigate("/")
      } else {
        setError(
          res?.error || "Invalid credentials. Please contact the invigilator."
        )
      }
    } catch {
      setError("Server connection failed. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-md flex-col gap-6">
        <Tabs
          value="participant"
          onValueChange={(value) => {
            if (value === "admin") navigate("/admin")
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="participant">Participant</TabsTrigger>
            <TabsTrigger value="admin">Admin Panel</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-2xl border bg-card p-2 shadow-sm">
            <img
              src={APP_CONFIG.logoUrl}
              alt={APP_CONFIG.logoAlt}
              className="size-full object-contain"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-black tracking-tight">
              {APP_CONFIG.appTitle}
            </h1>
            <p className="text-sm font-medium text-muted-foreground">
              {APP_CONFIG.providerFullName}
            </p>
          </div>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>Participant Login</CardTitle>
            <CardDescription>
              Enter your registered roll number and phone passcode to begin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="flex flex-col gap-5">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="rollNo">Roll Number</FieldLabel>
                  <Input
                    id="rollNo"
                    type="text"
                    required
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="font-mono"
                    placeholder="e.g., 22ABC101"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="password">
                    Passcode (Phone Number)
                  </FieldLabel>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="font-mono"
                    placeholder="Enter 10-digit number"
                  />
                </Field>
              </FieldGroup>

              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertTitle>Authentication Failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full font-bold"
              >
                {loading ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Authenticating...
                  </>
                ) : (
                  "Access Assessment"
                )}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="justify-center border-t bg-muted/40 py-3 text-center text-xs text-muted-foreground">
            By logging in, you agree to the strict zero-tolerance academic
            integrity policy.
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
