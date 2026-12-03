import { type ChangeEvent, type FormEvent } from "react"
import { ArrowLeftIcon, UploadCloudIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { getDifficultyBadgeVariant } from "@/lib/format"
import type {
  AssessmentSummary,
  Question,
  StagedUser,
} from "@/types/assessment"

export interface NewAssessmentState {
  title: string
  duration: number | string
  selectedProblems: string[]
}

export interface ManualUserState {
  roll: string
  name: string
  email: string
  phone: string
}

interface AssessmentFormViewProps {
  editingAssessment: AssessmentSummary | null
  newAssessment: NewAssessmentState
  problemPool: Question[]
  stagedUsers: StagedUser[]
  manualUser: ManualUserState
  onBack: () => void
  onAssessmentChange: (next: NewAssessmentState) => void
  onToggleProblem: (id: string) => void
  onExcelUpload: (e: ChangeEvent<HTMLInputElement>) => void
  onManualUserChange: (next: ManualUserState) => void
  onAddManualUser: () => void
  onClearUsers: () => void
  onRemoveUser: (index: number) => void
  onSubmit: (e: FormEvent) => void
}

export function AssessmentFormView({
  editingAssessment,
  newAssessment,
  problemPool,
  stagedUsers,
  manualUser,
  onBack,
  onAssessmentChange,
  onToggleProblem,
  onExcelUpload,
  onManualUserChange,
  onAddManualUser,
  onClearUsers,
  onRemoveUser,
  onSubmit,
}: AssessmentFormViewProps) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-12">
      <div>
        <Button variant="link" onClick={onBack} className="px-0">
          <ArrowLeftIcon data-icon="inline-start" />
          Back to Assessments
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">
            {editingAssessment ? "Edit Assessment" : "Create New Assessment"}
          </CardTitle>
          <CardDescription>
            {editingAssessment
              ? `Editing ${editingAssessment.status.toUpperCase()} assessment.`
              : "Create and map users before launching."}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-8">
          {editingAssessment?.status === "active" && (
            <Alert>
              <AlertDescription>
                Active edit warning: removing users blocks them immediately, and
                removing questions deletes related submissions and scores.
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={onSubmit} className="flex flex-col gap-8">
            <FieldGroup className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="assessment-title">
                  Assessment Title
                </FieldLabel>
                <Input
                  id="assessment-title"
                  type="text"
                  placeholder="e.g., Code Sprint - Round 1"
                  value={newAssessment.title}
                  onChange={(e) =>
                    onAssessmentChange({
                      ...newAssessment,
                      title: e.target.value,
                    })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="assessment-duration">
                  Duration (Minutes)
                </FieldLabel>
                <Input
                  id="assessment-duration"
                  type="number"
                  placeholder="120"
                  value={newAssessment.duration}
                  onChange={(e) =>
                    onAssessmentChange({
                      ...newAssessment,
                      duration: e.target.value,
                    })
                  }
                />
              </Field>
            </FieldGroup>

            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold">
                Select Problems ({newAssessment.selectedProblems.length}{" "}
                selected)
              </span>
              <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg border bg-muted/30 p-2">
                {problemPool.map((prob) => {
                  const problemId = String(prob.id || prob._id)
                  const difficulty = prob.difficulty || "Medium"
                  const checked =
                    newAssessment.selectedProblems.includes(problemId)

                  return (
                    <label
                      key={problemId}
                      className="flex cursor-pointer items-center justify-between rounded-md p-3 transition-colors hover:bg-card"
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => onToggleProblem(problemId)}
                        />
                        <span className="text-sm font-medium">
                          {prob.title}
                        </span>
                      </div>
                      <Badge variant={getDifficultyBadgeVariant(difficulty)}>
                        {difficulty}
                      </Badge>
                    </label>
                  )
                })}
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-6">
              <h3 className="text-xl font-bold">Authorize Participants</h3>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Card className="border-dashed bg-muted/30">
                  <CardContent className="flex flex-col items-center gap-3 pt-6 text-center">
                    <UploadCloudIcon className="size-10 text-muted-foreground" />
                    <div className="flex flex-col gap-1">
                      <p className="font-bold">Upload Excel File</p>
                      <p className="text-xs text-muted-foreground">
                        Requires columns: Roll Number, Name, Email, Phone
                      </p>
                    </div>
                    <Input
                      type="file"
                      accept=".xlsx, .csv"
                      onChange={onExcelUpload}
                      className="cursor-pointer"
                    />
                  </CardContent>
                </Card>

                <Card className="bg-muted/30">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Add Single Participant
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        type="text"
                        placeholder="Roll Number *"
                        value={manualUser.roll}
                        onChange={(e) =>
                          onManualUserChange({
                            ...manualUser,
                            roll: e.target.value,
                          })
                        }
                      />
                      <Input
                        type="text"
                        placeholder="Phone (Passcode) *"
                        value={manualUser.phone}
                        onChange={(e) =>
                          onManualUserChange({
                            ...manualUser,
                            phone: e.target.value,
                          })
                        }
                      />
                    </div>
                    <Input
                      type="text"
                      placeholder="Full Name"
                      value={manualUser.name}
                      onChange={(e) =>
                        onManualUserChange({
                          ...manualUser,
                          name: e.target.value,
                        })
                      }
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={onAddManualUser}
                      className="w-full font-bold"
                    >
                      Add to Mapped List
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-3 text-xs font-bold">
                  <span>
                    MAPPED USERS READY FOR EXAM ({stagedUsers.length})
                  </span>
                  {stagedUsers.length > 0 && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={onClearUsers}
                      className="text-destructive"
                    >
                      Clear All
                    </Button>
                  )}
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {stagedUsers.length === 0 ? (
                    <div className="p-4 text-center text-sm font-medium text-muted-foreground">
                      No users mapped yet.
                    </div>
                  ) : (
                    stagedUsers.map((u, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between border-b p-3 text-sm last:border-0 hover:bg-muted/40"
                      >
                        <span className="font-mono">
                          {u.username}{" "}
                          <span className="ml-2 font-sans text-muted-foreground">
                            - {u.fullName || u.username || "No Name"}
                          </span>
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => onRemoveUser(i)}
                          className="text-destructive"
                        >
                          Remove
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            <Button type="submit" size="lg" className="h-12 w-full font-bold">
              {editingAssessment
                ? "SAVE ASSESSMENT CHANGES"
                : "FINALIZE & CREATE ASSESSMENT"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
