import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react"
import * as XLSX from "xlsx"
import {
  BookOpenIcon,
  ClockIcon,
  Code2Icon,
  FilePlusIcon,
  LayoutListIcon,
  LockIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminAuthView } from "@/components/admin/AdminAuthView"
import {
  AssessmentFormView,
  type ManualUserState,
  type NewAssessmentState,
} from "@/components/admin/AssessmentFormView"
import { LeaderboardView } from "@/components/admin/LeaderboardView"
import {
  QuestionBankView,
  type QuestionFormState,
} from "@/components/admin/QuestionBankView"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import {
  addQuestion,
  createAssessment,
  deleteAssessment,
  fetchAllQuestions,
  fetchAllQuestionsFull,
  fetchAssessments,
  fetchLeaderboard,
  loginAdmin,
  removeQuestion,
  startAssessment,
  updateAssessment,
  updateQuestion,
  verifyToken,
} from "@/lib/api"
import { APP_CONFIG } from "@/lib/config"
import type {
  AssessmentSummary,
  LeaderboardEntry,
  Question,
  StagedUser,
  SupportedLanguage,
} from "@/types/assessment"

const createEmptyQuestionForm = (): QuestionFormState => ({
  title: "",
  difficulty: "Medium",
  points: 10,
  task: "",
  description: "",
  constraints: "",
  inputFormat: "",
  outputFormat: "",
  examplesText: "[]",
  hiddenTestCasesText: "[]",
  templates: {
    cpp: { visibleCode: "", hiddenDriver: "" },
    python: { visibleCode: "", hiddenDriver: "" },
    java: { visibleCode: "", hiddenDriver: "" },
  },
})

const toJsonEditor = (value: unknown) => JSON.stringify(value || [], null, 2)

const toQuestionForm = (question: Question): QuestionFormState => ({
  title: question.title || "",
  difficulty: question.difficulty || "Medium",
  points: question.points ?? 10,
  task: question.task || "",
  description: question.description || "",
  constraints: question.constraints || "",
  inputFormat: question.inputFormat || "",
  outputFormat: question.outputFormat || "",
  examplesText: toJsonEditor(question.examples),
  hiddenTestCasesText: toJsonEditor(question.hiddenTestCases),
  templates: {
    cpp: {
      visibleCode: question.templates?.cpp?.visibleCode || "",
      hiddenDriver: question.templates?.cpp?.hiddenDriver || "",
    },
    python: {
      visibleCode: question.templates?.python?.visibleCode || "",
      hiddenDriver: question.templates?.python?.hiddenDriver || "",
    },
    java: {
      visibleCode: question.templates?.java?.visibleCode || "",
      hiddenDriver: question.templates?.java?.hiddenDriver || "",
    },
  },
})

const normalizeColumnName = (name: string) =>
  String(name || "")
    .toLowerCase()
    .replace(/[\s_-]/g, "")

const getColumnByAlias = (
  row: Record<string, unknown>,
  aliases: string[]
): string => {
  const keys = Object.keys(row || {})
  const normalizedAliases = aliases.map(normalizeColumnName)

  for (const key of keys) {
    if (normalizedAliases.includes(normalizeColumnName(key))) {
      const value = row[key]
      return value == null ? "" : String(value).trim()
    }
  }
  return ""
}

const upsertStagedUsers = (
  existingUsers: StagedUser[],
  incomingUsers: StagedUser[]
): StagedUser[] => {
  const mergedByUsername = new Map(
    (existingUsers || []).map((user) => [
      String(user.username || "").trim(),
      user,
    ])
  )

  for (const incoming of incomingUsers || []) {
    const username = String(incoming.username || "").trim()
    if (!username) continue

    const previous = mergedByUsername.get(username) || {
      username,
      fullName: "",
      email: "",
      phone: "",
    }

    mergedByUsername.set(username, {
      ...previous,
      username,
      fullName: String(incoming.fullName || "").trim() || previous.fullName,
      email: String(incoming.email || "").trim() || previous.email,
      phone: String(incoming.phone || "").trim() || previous.phone,
    })
  }

  return Array.from(mergedByUsername.values())
}

type AdminTab = "assessments" | "leaderboard" | "questions"

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isVerifyingToken, setIsVerifyingToken] = useState(true)
  const [adminId, setAdminId] = useState("")
  const [adminPassword, setAdminPassword] = useState("")
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState("")

  const [activeTab, setActiveTab] = useState<AdminTab>("assessments")
  const [isCreating, setIsCreating] = useState(false)
  const [problemPool, setProblemPool] = useState<Question[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState(false)
  const [assessmentsList, setAssessmentsList] = useState<AssessmentSummary[]>(
    []
  )
  const [questionBank, setQuestionBank] = useState<Question[]>([])
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(
    null
  )
  const [questionForm, setQuestionForm] = useState<QuestionFormState>(
    createEmptyQuestionForm()
  )
  const [questionError, setQuestionError] = useState("")
  const [isSavingQuestion, setIsSavingQuestion] = useState(false)
  const [editingAssessment, setEditingAssessment] =
    useState<AssessmentSummary | null>(null)

  const [stagedUsers, setStagedUsers] = useState<StagedUser[]>([])
  const [manualUser, setManualUser] = useState<ManualUserState>({
    roll: "",
    name: "",
    email: "",
    phone: "",
  })
  const [newAssessment, setNewAssessment] = useState<NewAssessmentState>({
    title: "",
    duration: 120,
    selectedProblems: [],
  })

  const resetAssessmentForm = () => {
    setEditingAssessment(null)
    setStagedUsers([])
    setNewAssessment({ title: "", duration: 120, selectedProblems: [] })
  }

  const loadQuestionData = useCallback(async () => {
    const [poolRes, fullRes] = await Promise.all([
      fetchAllQuestions(),
      fetchAllQuestionsFull(),
    ])
    setProblemPool(poolRes?.data || [])
    setQuestionBank(fullRes?.data || [])
  }, [])

  const loadLeaderboard = useCallback(async () => {
    setIsLeaderboardLoading(true)
    try {
      const res = await fetchLeaderboard()
      setLeaderboard(res?.data || [])
    } finally {
      setIsLeaderboardLoading(false)
    }
  }, [])

  const refreshAssessments = useCallback(async () => {
    const res = await fetchAssessments()
    setAssessmentsList(res?.data || [])
  }, [])

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("token")
      if (token) {
        const result = await verifyToken()
        if (result.success && result.verified && result.isAdmin) {
          setIsAuthenticated(true)
        } else {
          localStorage.removeItem("token")
        }
      }
      setIsVerifyingToken(false)
    }
    checkAuth()
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    loadQuestionData()
    loadLeaderboard()
    refreshAssessments()
  }, [isAuthenticated, loadQuestionData, loadLeaderboard, refreshAssessments])

  const handleAdminLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthError("")

    try {
      const res = await loginAdmin(adminId, adminPassword)
      if (res.success) {
        setIsAuthenticated(true)
      } else {
        setAuthError(res.error || "Login failed")
      }
    } catch {
      setAuthError("Server connection failed. Please try again.")
    } finally {
      setAuthLoading(false)
    }
  }

  const toggleProblem = (id: string) => {
    const normalizedId = String(id)
    setNewAssessment((prev) => ({
      ...prev,
      selectedProblems: prev.selectedProblems.includes(normalizedId)
        ? prev.selectedProblems.filter((pId) => pId !== normalizedId)
        : [...prev.selectedProblems, normalizedId],
    }))
  }

  const handleEditAssessment = (assessment: AssessmentSummary) => {
    if (assessment.status === "finished") {
      toast.add({
        type: "error",
        title: "Cannot Edit",
        description: "Finished assessments cannot be edited.",
      })
      return
    }

    const selectedProblems = (assessment.questions || []).map((qId) =>
      String(qId)
    )
    const hydratedUsers: StagedUser[] = (assessment.allowedUsers || []).map(
      (username) => ({
        username: String(username),
        fullName: "",
        email: "",
        phone: "",
      })
    )

    setEditingAssessment(assessment)
    setNewAssessment({
      title: assessment.title || "",
      duration: assessment.durationMinutes ?? 120,
      selectedProblems,
    })
    setStagedUsers(hydratedUsers)
    setIsCreating(true)
  }

  const handleNewQuestion = () => {
    setSelectedQuestionId(null)
    setQuestionForm(createEmptyQuestionForm())
    setQuestionError("")
  }

  const handleSelectQuestion = (question: Question) => {
    setSelectedQuestionId(question._id || question.id || null)
    setQuestionForm(toQuestionForm(question))
    setQuestionError("")
  }

  const handleQuestionFieldChange = <K extends keyof QuestionFormState>(
    field: K,
    value: QuestionFormState[K]
  ) => {
    setQuestionForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleTemplateFieldChange = (
    language: SupportedLanguage,
    field: "visibleCode" | "hiddenDriver",
    value: string
  ) => {
    setQuestionForm((prev) => ({
      ...prev,
      templates: {
        ...prev.templates,
        [language]: {
          ...prev.templates[language],
          [field]: value,
        },
      },
    }))
  }

  const buildQuestionPayload = () => {
    let examples: unknown[]
    let hiddenTestCases: unknown[]

    try {
      examples = JSON.parse(questionForm.examplesText || "[]")
      hiddenTestCases = JSON.parse(questionForm.hiddenTestCasesText || "[]")
    } catch {
      throw new Error(
        "Examples and hidden test cases must be valid JSON arrays."
      )
    }

    if (!Array.isArray(examples) || !Array.isArray(hiddenTestCases)) {
      throw new Error("Examples and hidden test cases must be JSON arrays.")
    }

    return {
      title: questionForm.title.trim(),
      difficulty: questionForm.difficulty,
      points: Number(questionForm.points),
      task: questionForm.task,
      description: questionForm.description,
      constraints: questionForm.constraints,
      inputFormat: questionForm.inputFormat,
      outputFormat: questionForm.outputFormat,
      examples,
      hiddenTestCases,
      templates: questionForm.templates,
    }
  }

  const handleSaveQuestion = async () => {
    setQuestionError("")
    setIsSavingQuestion(true)

    try {
      const payload = buildQuestionPayload()
      if (!payload.title || !payload.task) {
        throw new Error("Title and task are required.")
      }

      const res = selectedQuestionId
        ? await updateQuestion(selectedQuestionId, payload)
        : await addQuestion(payload)

      if (!res?.success) {
        throw new Error(res?.error || "Failed to save question.")
      }

      await loadQuestionData()
      const savedQuestionId =
        selectedQuestionId ||
        (res as { questionId?: string }).questionId ||
        null

      if (savedQuestionId) {
        const fullRes = await fetchAllQuestionsFull()
        const savedQuestion = (fullRes?.data || []).find(
          (q) => (q._id || q.id) === savedQuestionId
        )
        setQuestionBank(fullRes?.data || [])
        if (savedQuestion) {
          setSelectedQuestionId(savedQuestion._id || savedQuestion.id || null)
          setQuestionForm(toQuestionForm(savedQuestion))
        }
      }

      toast.add({
        type: "success",
        title: selectedQuestionId
          ? "Question updated successfully!"
          : "Question created successfully!",
      })
    } catch (err) {
      setQuestionError(
        err instanceof Error ? err.message : "Failed to save question."
      )
    } finally {
      setIsSavingQuestion(false)
    }
  }

  const handleDeleteQuestion = async () => {
    if (!selectedQuestionId) return
    const res = await removeQuestion(selectedQuestionId)
    if (res?.success) {
      await loadQuestionData()
      handleNewQuestion()
      toast.add({
        type: "success",
        title: "Question deleted successfully!",
      })
    } else {
      setQuestionError(res?.error || "Failed to delete question.")
    }
  }

  const handleExcelUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (evt) => {
      const bstr = evt.target?.result
      const wb = XLSX.read(bstr, { type: "binary" })
      const wsname = wb.SheetNames[0]
      const ws = wb.Sheets[wsname]
      const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws)

      const formatted = data
        .map((row) => ({
          username: getColumnByAlias(row, [
            "Roll Number",
            "roll",
            "rollnumber",
            "roll no",
            "roll_no",
            "username",
          ]),
          fullName: getColumnByAlias(row, ["Full Name", "fullname", "name"]),
          email: getColumnByAlias(row, ["Email", "email"]),
          phone: getColumnByAlias(row, [
            "Phone",
            "phone",
            "Phone Number",
            "phonenumber",
            "mobile",
          ]),
        }))
        .filter((u) => u.username && u.phone)

      setStagedUsers((prev) => upsertStagedUsers(prev, formatted))
    }
    reader.readAsBinaryString(file)
    e.target.value = ""
  }

  const addManualUser = () => {
    const roll = String(manualUser.roll || "").trim()
    const phone = String(manualUser.phone || "").trim()
    const fullName = String(manualUser.name || "").trim()
    const email = String(manualUser.email || "").trim()

    if (!roll || !phone) {
      toast.add({
        type: "error",
        title: "Validation Error",
        description: "Roll Number and Phone are required.",
      })
      return
    }

    setStagedUsers((prev) =>
      upsertStagedUsers(prev, [
        { username: roll, fullName, email, phone },
      ])
    )
    setManualUser({ roll: "", name: "", email: "", phone: "" })
  }

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!newAssessment.title) {
      toast.add({
        type: "error",
        title: "Please provide an assessment title.",
      })
      return
    }
    if (newAssessment.selectedProblems.length === 0) {
      toast.add({
        type: "error",
        title: "Please select at least one problem.",
      })
      return
    }
    if (stagedUsers.length === 0) {
      toast.add({
        type: "error",
        title: "Please add at least one user.",
      })
      return
    }

    const payload = {
      title: newAssessment.title,
      duration: Number(newAssessment.duration),
      selectedProblems: newAssessment.selectedProblems.map((pId) =>
        String(pId)
      ),
      users: stagedUsers,
    }

    const targetId = editingAssessment?._id || editingAssessment?.id
    const res = targetId
      ? await updateAssessment(targetId, payload)
      : await createAssessment(payload)

    if (res?.success) {
      toast.add({
        type: "success",
        title: editingAssessment
          ? "Assessment updated successfully!"
          : "Assessment Live and Users Mapped!",
      })
      setIsCreating(false)
      resetAssessmentForm()
      refreshAssessments()
    } else {
      toast.add({
        type: "error",
        title: res?.error || "Failed to save assessment",
      })
    }
  }

  const handleStartExam = async (assessmentId: string) => {
    const res = await startAssessment(assessmentId, "active")
    if (res?.success) {
      toast.add({ type: "success", title: "Exam is now LIVE!" })
      refreshAssessments()
    } else {
      toast.add({
        type: "error",
        title: "Failed to start exam",
        description: res?.error,
      })
    }
  }

  const handleEndExam = async (assessmentId: string) => {
    const res = await startAssessment(assessmentId, "finished")
    if (res?.success) {
      toast.add({ type: "success", title: "Exam has ended!" })
      refreshAssessments()
    } else {
      toast.add({
        type: "error",
        title: "Failed to end exam",
        description: res?.error,
      })
    }
  }

  const handleDeleteAssessment = async (assessmentId: string) => {
    const res = await deleteAssessment(assessmentId)
    if (res?.success) {
      toast.add({
        type: "success",
        title: "Assessment deleted successfully!",
      })
      refreshAssessments()
    } else {
      toast.add({
        type: "error",
        title: "Failed to delete assessment",
        description: res?.error,
      })
    }
  }

  if (isVerifyingToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Spinner className="size-10" />
        <p className="text-muted-foreground">Verifying credentials...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <AdminAuthView
        adminId={adminId}
        adminPassword={adminPassword}
        authLoading={authLoading}
        authError={authError}
        onAdminIdChange={setAdminId}
        onAdminPasswordChange={setAdminPassword}
        onSubmit={handleAdminLogin}
      />
    )
  }

  const liveAssessmentsCount = assessmentsList.filter(
    (a) => a.status === "active"
  ).length
  const totalMappedUsersCount = assessmentsList.reduce(
    (sum, a) => sum + (a.allowedUsers?.length || 0),
    0
  )

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* HEADER ROW 1: Branding & Session Controls (Matches Participant Panel) */}
      <nav className="flex h-16 w-full items-center justify-between border-b bg-card px-6">
        <div className="flex items-center gap-3">
          <div className="size-8 overflow-hidden rounded">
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
          <Badge variant="secondary" className="font-bold">
            Admin
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="outline" className="hidden gap-1.5 sm:inline-flex">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
            System Online
          </Badge>

          <Button
            variant="destructive"
            size="sm"
            className="font-bold"
            onClick={() => {
              setIsAuthenticated(false)
              localStorage.removeItem("token")
            }}
          >
            <LockIcon data-icon="inline-start" />
            Lock Session
          </Button>
        </div>
      </nav>

      {/* HEADER ROW 2: Sticky Navigation Tabs & Quick Actions */}
      <div className="sticky top-0 z-10 w-full border-b bg-background/90 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              setActiveTab(value as AdminTab)
              setIsCreating(false)
              resetAssessmentForm()
            }}
          >
            <TabsList>
              <TabsTrigger value="assessments" className="gap-2 font-semibold">
                <LayoutListIcon className="size-4" />
                <span>Assessments</span>
                <Badge variant="secondary" className="ml-0.5 px-1.5 text-xs">
                  {assessmentsList.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="leaderboard" className="gap-2 font-semibold">
                <TrophyIcon className="size-4" />
                <span>Live Leaderboard</span>
                <Badge variant="secondary" className="ml-0.5 px-1.5 text-xs">
                  {leaderboard.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="questions" className="gap-2 font-semibold">
                <FilePlusIcon className="size-4" />
                <span>Question Bank</span>
                <Badge variant="secondary" className="ml-0.5 px-1.5 text-xs">
                  {questionBank.length}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {activeTab === "assessments" && !isCreating && (
            <Button
              size="sm"
              className="font-bold"
              onClick={() => {
                resetAssessmentForm()
                setIsCreating(true)
              }}
            >
              <PlusIcon data-icon="inline-start" />
              Create Assessment
            </Button>
          )}
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-6">
        {activeTab === "assessments" && !isCreating && (
          <div className="flex flex-col gap-6">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card>
                <CardContent className="flex items-center justify-between pt-6">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Assessments
                    </span>
                    <p className="mt-1 text-2xl font-black tabular-nums">
                      {assessmentsList.length}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-primary">
                    <LayoutListIcon className="size-5" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex items-center justify-between pt-6">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Live Now
                    </span>
                    <p className="mt-1 text-2xl font-black text-emerald-600 tabular-nums dark:text-emerald-400">
                      {liveAssessmentsCount}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <PlayIcon className="size-5" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex items-center justify-between pt-6">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Question Bank
                    </span>
                    <p className="mt-1 text-2xl font-black tabular-nums">
                      {questionBank.length}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-primary">
                    <BookOpenIcon className="size-5" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex items-center justify-between pt-6">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      Mapped Users
                    </span>
                    <p className="mt-1 text-2xl font-black tabular-nums">
                      {totalMappedUsersCount}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-primary">
                    <UsersIcon className="size-5" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {assessmentsList.length === 0 ? (
              <Empty className="border-2 border-dashed py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FilePlusIcon />
                  </EmptyMedia>
                  <EmptyTitle>No assessments created yet</EmptyTitle>
                  <EmptyDescription>
                    Click the button below to launch your first round.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    onClick={() => {
                      resetAssessmentForm()
                      setIsCreating(true)
                    }}
                  >
                    <PlusIcon data-icon="inline-start" />
                    Create New Assessment
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <div className="flex flex-col gap-4">
                {assessmentsList.map((assessment) => {
                  const assessmentId = assessment._id || assessment.id || ""
                  return (
                    <Card
                      key={assessmentId}
                      className="transition-shadow hover:shadow-md"
                    >
                      <CardHeader className="flex-row flex-wrap items-start justify-between gap-4">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2.5">
                            <Badge
                              variant={
                                assessment.status === "active"
                                  ? "default"
                                  : "secondary"
                              }
                              className="gap-1.5"
                            >
                              {assessment.status === "active" && (
                                <span className="size-1.5 animate-pulse rounded-full bg-current" />
                              )}
                              {assessment.status.toUpperCase()}
                            </Badge>
                            <span className="font-mono text-xs text-muted-foreground">
                              ID-{String(assessmentId).slice(-6).toUpperCase()}
                            </span>
                          </div>
                          <CardTitle className="text-xl">
                            {assessment.title}
                          </CardTitle>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {assessment.status !== "finished" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditAssessment(assessment)}
                            >
                              <PencilIcon data-icon="inline-start" />
                              Edit
                            </Button>
                          )}

                          {assessment.status === "waiting" && (
                            <AlertDialog>
                              <AlertDialogTrigger
                                render={<Button size="sm" />}
                              >
                                <PlayIcon data-icon="inline-start" />
                                Start
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Start Assessment
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to start this exam?
                                    Students will be able to enter immediately.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      handleStartExam(assessmentId)
                                    }
                                  >
                                    Start Exam
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}

                          {assessment.status === "active" && (
                            <AlertDialog>
                              <AlertDialogTrigger
                                render={
                                  <Button variant="destructive" size="sm" />
                                }
                              >
                                <SquareIcon data-icon="inline-start" />
                                End
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    End Assessment
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to END this exam?
                                    Students will no longer be able to submit.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleEndExam(assessmentId)}
                                  >
                                    End Exam
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}

                          {assessment.status !== "active" && (
                            <AlertDialog>
                              <AlertDialogTrigger
                                render={
                                  <Button variant="destructive" size="sm" />
                                }
                              >
                                <Trash2Icon data-icon="inline-start" />
                                Delete
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Delete Assessment
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to DELETE this
                                    assessment? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      handleDeleteAssessment(assessmentId)
                                    }
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </CardHeader>

                      <CardContent className="grid grid-cols-3 gap-4 border-t pt-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <UsersIcon className="size-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">
                              Mapped Users
                            </span>
                            <span className="text-base font-bold tabular-nums">
                              {assessment.allowedUsers?.length || 0}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <Code2Icon className="size-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">
                              Problems
                            </span>
                            <span className="text-base font-bold tabular-nums">
                              {assessment.questions?.length || 0}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <ClockIcon className="size-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">
                              Duration
                            </span>
                            <span className="text-base font-bold tabular-nums">
                              {assessment.durationMinutes} Mins
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "assessments" && isCreating && (
          <AssessmentFormView
            editingAssessment={editingAssessment}
            newAssessment={newAssessment}
            problemPool={problemPool}
            stagedUsers={stagedUsers}
            manualUser={manualUser}
            onBack={() => {
              setIsCreating(false)
              resetAssessmentForm()
            }}
            onAssessmentChange={setNewAssessment}
            onToggleProblem={toggleProblem}
            onExcelUpload={handleExcelUpload}
            onManualUserChange={setManualUser}
            onAddManualUser={addManualUser}
            onClearUsers={() => setStagedUsers([])}
            onRemoveUser={(idx) =>
              setStagedUsers(stagedUsers.filter((_, i) => i !== idx))
            }
            onSubmit={handleCreateSubmit}
          />
        )}

        {activeTab === "leaderboard" && (
          <LeaderboardView
            leaderboard={leaderboard}
            isLoading={isLeaderboardLoading}
            onRefresh={loadLeaderboard}
          />
        )}

        {activeTab === "questions" && (
          <QuestionBankView
            questionBank={questionBank}
            selectedQuestionId={selectedQuestionId}
            questionForm={questionForm}
            questionError={questionError}
            isSavingQuestion={isSavingQuestion}
            onNewQuestion={handleNewQuestion}
            onSelectQuestion={handleSelectQuestion}
            onFieldChange={handleQuestionFieldChange}
            onTemplateChange={handleTemplateFieldChange}
            onSaveQuestion={handleSaveQuestion}
            onDeleteQuestion={handleDeleteQuestion}
          />
        )}
      </main>
    </div>
  )
}
