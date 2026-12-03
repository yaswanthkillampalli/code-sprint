import { useMemo, useState } from "react"
import Editor from "@monaco-editor/react"
import {
  AwardIcon,
  Code2Icon,
  FileTextIcon,
  FlaskConicalIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import { Textarea } from "@/components/ui/textarea"
import { getDifficultyBadgeVariant } from "@/lib/format"
import type {
  Difficulty,
  Question,
  QuestionTemplates,
  SupportedLanguage,
} from "@/types/assessment"
import { cn } from "cn"

export interface QuestionFormState {
  title: string
  difficulty: Difficulty
  points: number | string
  task: string
  description: string
  constraints: string
  inputFormat: string
  outputFormat: string
  examplesText: string
  hiddenTestCasesText: string
  templates: QuestionTemplates
}

const DIFFICULTY_ITEMS: { label: string; value: Difficulty }[] = [
  { label: "Easy", value: "Easy" },
  { label: "Medium", value: "Medium" },
  { label: "Hard", value: "Hard" },
]

const LANGUAGES: { value: SupportedLanguage; label: string }[] = [
  { value: "cpp", label: "C++" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
]

function parseJsonArrayInfo(text: string): { valid: boolean; count: number } {
  try {
    const parsed = JSON.parse(text || "[]")
    if (Array.isArray(parsed)) {
      return { valid: true, count: parsed.length }
    }
    return { valid: false, count: 0 }
  } catch {
    return { valid: false, count: 0 }
  }
}

interface QuestionBankViewProps {
  questionBank: Question[]
  selectedQuestionId: string | null
  questionForm: QuestionFormState
  questionError: string
  isSavingQuestion: boolean
  onNewQuestion: () => void
  onSelectQuestion: (question: Question) => void
  onFieldChange: <K extends keyof QuestionFormState>(
    field: K,
    value: QuestionFormState[K]
  ) => void
  onTemplateChange: (
    language: SupportedLanguage,
    field: "visibleCode" | "hiddenDriver",
    value: string
  ) => void
  onSaveQuestion: () => void
  onDeleteQuestion: () => void
}

export function QuestionBankView({
  questionBank,
  selectedQuestionId,
  questionForm,
  questionError,
  isSavingQuestion,
  onNewQuestion,
  onSelectQuestion,
  onFieldChange,
  onTemplateChange,
  onSaveQuestion,
  onDeleteQuestion,
}: QuestionBankViewProps) {
  const { theme } = useTheme()
  const isDarkTheme =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)

  const [searchQuery, setSearchQuery] = useState("")
  const [difficultyFilter, setDifficultyFilter] = useState<
    "All" | Difficulty
  >("All")
  const [editorSection, setEditorSection] = useState<
    "details" | "testcases" | "templates"
  >("details")
  const [activeLang, setActiveLang] = useState<SupportedLanguage>("cpp")

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return questionBank.filter((item) => {
      if (difficultyFilter !== "All" && item.difficulty !== difficultyFilter) {
        return false
      }
      if (q && !String(item.title || "").toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [questionBank, searchQuery, difficultyFilter])

  const examplesInfo = useMemo(
    () => parseJsonArrayInfo(questionForm.examplesText),
    [questionForm.examplesText]
  )
  const hiddenCasesInfo = useMemo(
    () => parseJsonArrayInfo(questionForm.hiddenTestCasesText),
    [questionForm.hiddenTestCasesText]
  )

  const formatJsonField = (
    field: "examplesText" | "hiddenTestCasesText",
    raw: string
  ) => {
    try {
      const parsed = JSON.parse(raw || "[]")
      onFieldChange(field, JSON.stringify(parsed, null, 2))
    } catch {
      // Leave invalid JSON untouched so the user can fix syntax
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      {/* LEFT SIDEBAR: QUESTION BANK LIST */}
      <Card className="overflow-hidden lg:sticky lg:top-20">
        <CardHeader className="gap-3 border-b pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base">Question Bank</CardTitle>
              <CardDescription>
                {questionBank.length} question{questionBank.length === 1 ? "" : "s"}
              </CardDescription>
            </div>
            <Button size="sm" onClick={onNewQuestion} className="font-bold">
              <PlusIcon data-icon="inline-start" />
              New
            </Button>
          </div>

          <div className="relative">
            <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["All", "Easy", "Medium", "Hard"] as const).map((diff) => (
              <Button
                key={diff}
                type="button"
                size="xs"
                variant={difficultyFilter === diff ? "default" : "outline"}
                onClick={() => setDifficultyFilter(diff)}
                className="font-semibold"
              >
                {diff}
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="flex max-h-[calc(100vh-310px)] flex-col gap-2 overflow-y-auto pt-3">
          {filteredQuestions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {questionBank.length === 0
                ? "No questions found. Create one from the editor."
                : "No questions match your search."}
            </div>
          ) : (
            filteredQuestions.map((question) => {
              const qId = question._id || question.id || ""
              const isSelected = selectedQuestionId === qId

              return (
                <button
                  key={qId}
                  type="button"
                  onClick={() => onSelectQuestion(question)}
                  className={cn(
                    "w-full rounded-xl border p-3.5 text-left transition-all",
                    isSelected
                      ? "border-primary border-l-4 bg-primary/5 shadow-xs"
                      : "border-transparent hover:border-border hover:bg-muted/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm leading-snug font-semibold">
                      {question.title}
                    </span>
                    <Badge
                      variant={getDifficultyBadgeVariant(question.difficulty)}
                      className="shrink-0 text-[10px]"
                    >
                      {question.difficulty}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-mono">
                      PROB-{String(qId || "NA").slice(-4).toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-primary">
                      <AwardIcon className="size-3" />
                      {question.points} XP
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* RIGHT PANE: CLEAN TABBED QUESTION EDITOR */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-xl">
                {selectedQuestionId ? "Edit Question" : "Create Question"}
              </CardTitle>
              <Badge variant={selectedQuestionId ? "secondary" : "outline"}>
                {selectedQuestionId
                  ? `PROB-${String(selectedQuestionId).slice(-4).toUpperCase()}`
                  : "New Draft"}
              </Badge>
            </div>
            <CardDescription>
              Organize problem statement, test cases, and language templates.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2.5">
            {selectedQuestionId && (
              <AlertDialog>
                <AlertDialogTrigger
                  render={<Button variant="destructive" size="sm" />}
                >
                  <Trash2Icon data-icon="inline-start" />
                  Delete
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Question</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete this question? This action
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onDeleteQuestion}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <Button
              size="sm"
              onClick={onSaveQuestion}
              disabled={isSavingQuestion}
              className="font-bold"
            >
              {isSavingQuestion ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {isSavingQuestion ? "Saving..." : "Save Question"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-6 pt-5">
          {questionError && (
            <Alert variant="destructive">
              <AlertDescription>{questionError}</AlertDescription>
            </Alert>
          )}

          <Tabs
            value={editorSection}
            onValueChange={(val) =>
              setEditorSection(val as "details" | "testcases" | "templates")
            }
          >
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="details" className="gap-2 font-semibold">
                <FileTextIcon className="size-4" />
                Problem Details
              </TabsTrigger>
              <TabsTrigger value="testcases" className="gap-2 font-semibold">
                <FlaskConicalIcon className="size-4" />
                Test Cases
                <Badge variant="secondary" className="ml-0.5 px-1.5 text-[10px]">
                  {examplesInfo.count + hiddenCasesInfo.count}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="templates" className="gap-2 font-semibold">
                <Code2Icon className="size-4" />
                Code Templates
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: PROBLEM DETAILS */}
            <TabsContent value="details" className="mt-5 flex flex-col gap-5">
              <FieldGroup className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="q-title">Question Title</FieldLabel>
                  <Input
                    id="q-title"
                    type="text"
                    placeholder="e.g., The Vowel Count Duel"
                    value={questionForm.title}
                    onChange={(e) => onFieldChange("title", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Difficulty</FieldLabel>
                  <Select
                    items={DIFFICULTY_ITEMS}
                    value={questionForm.difficulty}
                    onValueChange={(val) => {
                      if (val) onFieldChange("difficulty", val as Difficulty)
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {DIFFICULTY_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="q-points">Points (XP)</FieldLabel>
                  <Input
                    id="q-points"
                    type="number"
                    min="0"
                    placeholder="10"
                    value={questionForm.points}
                    onChange={(e) => onFieldChange("points", e.target.value)}
                  />
                </Field>
              </FieldGroup>

              <FieldGroup className="flex flex-col gap-4">
                <Field>
                  <FieldLabel htmlFor="q-task">Task Objective</FieldLabel>
                  <Textarea
                    id="q-task"
                    rows={2}
                    placeholder="Short one-sentence summary of what the participant must solve..."
                    value={questionForm.task}
                    onChange={(e) => onFieldChange("task", e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="q-desc">
                    Problem Description (Markdown supported)
                  </FieldLabel>
                  <Textarea
                    id="q-desc"
                    rows={5}
                    placeholder="Detailed explanation, story context, and rules..."
                    value={questionForm.description}
                    onChange={(e) =>
                      onFieldChange("description", e.target.value)
                    }
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="q-input">Input Format</FieldLabel>
                    <Textarea
                      id="q-input"
                      rows={3}
                      placeholder="Describe the input structure..."
                      value={questionForm.inputFormat}
                      onChange={(e) =>
                        onFieldChange("inputFormat", e.target.value)
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="q-output">Output Format</FieldLabel>
                    <Textarea
                      id="q-output"
                      rows={3}
                      placeholder="Describe the expected output..."
                      value={questionForm.outputFormat}
                      onChange={(e) =>
                        onFieldChange("outputFormat", e.target.value)
                      }
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="q-constraints">Constraints</FieldLabel>
                  <Textarea
                    id="q-constraints"
                    rows={3}
                    placeholder="e.g., 1 <= N <= 10^5"
                    value={questionForm.constraints}
                    onChange={(e) =>
                      onFieldChange("constraints", e.target.value)
                    }
                    className="font-mono text-sm"
                  />
                </Field>
              </FieldGroup>
            </TabsContent>

            {/* TAB 2: TEST CASES */}
            <TabsContent value="testcases" className="mt-5">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="flex flex-col gap-2.5 rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">Examples JSON</span>
                      <Badge
                        variant={examplesInfo.valid ? "secondary" : "destructive"}
                        className="text-[10px]"
                      >
                        {examplesInfo.valid
                          ? `${examplesInfo.count} sample(s)`
                          : "Invalid JSON"}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        formatJsonField(
                          "examplesText",
                          questionForm.examplesText
                        )
                      }
                      disabled={!examplesInfo.valid}
                    >
                      <SparklesIcon data-icon="inline-start" />
                      Format
                    </Button>
                  </div>
                  <Textarea
                    id="q-examples"
                    rows={14}
                    value={questionForm.examplesText}
                    onChange={(e) =>
                      onFieldChange("examplesText", e.target.value)
                    }
                    className="bg-background font-mono text-xs"
                  />
                </div>

                <div className="flex flex-col gap-2.5 rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">
                        Hidden Test Cases JSON
                      </span>
                      <Badge
                        variant={
                          hiddenCasesInfo.valid ? "secondary" : "destructive"
                        }
                        className="text-[10px]"
                      >
                        {hiddenCasesInfo.valid
                          ? `${hiddenCasesInfo.count} hidden`
                          : "Invalid JSON"}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        formatJsonField(
                          "hiddenTestCasesText",
                          questionForm.hiddenTestCasesText
                        )
                      }
                      disabled={!hiddenCasesInfo.valid}
                    >
                      <SparklesIcon data-icon="inline-start" />
                      Format
                    </Button>
                  </div>
                  <Textarea
                    id="q-hidden"
                    rows={14}
                    value={questionForm.hiddenTestCasesText}
                    onChange={(e) =>
                      onFieldChange("hiddenTestCasesText", e.target.value)
                    }
                    className="bg-background font-mono text-xs"
                  />
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: CODE TEMPLATES (LANGUAGE SWITCHER) */}
            <TabsContent value="templates" className="mt-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold">Language Starter & Driver</h3>
                  <p className="text-xs text-muted-foreground">
                    Keep{" "}
                    <code className="rounded bg-muted px-1 py-0.5 font-mono">
                      {"{{USER_CODE}}"}
                    </code>{" "}
                    inside the hidden driver where participant code is injected.
                  </p>
                </div>

                <Tabs
                  value={activeLang}
                  onValueChange={(val) =>
                    setActiveLang(val as SupportedLanguage)
                  }
                >
                  <TabsList>
                    {LANGUAGES.map((lang) => (
                      <TabsTrigger
                        key={lang.value}
                        value={lang.value}
                        className="font-semibold"
                      >
                        {lang.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    {LANGUAGES.find((l) => l.value === activeLang)?.label} ·
                    Visible Code
                  </span>
                  <div className="overflow-hidden rounded-xl border">
                    <Editor
                      height="360px"
                      language={activeLang}
                      theme={isDarkTheme ? "vs-dark" : "light"}
                      value={questionForm.templates[activeLang].visibleCode}
                      onChange={(value) =>
                        onTemplateChange(
                          activeLang,
                          "visibleCode",
                          value || ""
                        )
                      }
                      options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
                        lineHeight: 22,
                        padding: { top: 12 },
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        tabSize: 4,
                        insertSpaces: true,
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    {LANGUAGES.find((l) => l.value === activeLang)?.label} ·
                    Hidden Driver
                  </span>
                  <div className="overflow-hidden rounded-xl border">
                    <Editor
                      height="360px"
                      language={activeLang}
                      theme={isDarkTheme ? "vs-dark" : "light"}
                      value={questionForm.templates[activeLang].hiddenDriver}
                      onChange={(value) =>
                        onTemplateChange(
                          activeLang,
                          "hiddenDriver",
                          value || ""
                        )
                      }
                      options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
                        lineHeight: 22,
                        padding: { top: 12 },
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        tabSize: 4,
                        insertSpaces: true,
                      }}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
