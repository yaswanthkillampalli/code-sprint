export type ExamStatus = "waiting" | "countdown" | "active" | "finished"

export type Difficulty = "Easy" | "Medium" | "Hard"

export type SupportedLanguage = "cpp" | "python" | "java"

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  serverNow?: string
}

export interface UserSession {
  sessionId: string
  fullName: string
  username: string
}

export interface LoginResponse {
  success: boolean
  token?: string
  user?: UserSession
  assessment?: AssessmentSummary
  error?: string
}

export interface AdminLoginResponse {
  success: boolean
  token?: string
  error?: string
}

export interface VerifyTokenResponse {
  success: boolean
  verified: boolean
  isAdmin?: boolean
}

export interface AssessmentSummary {
  id?: string
  _id?: string
  title: string
  durationMinutes: number
  startTime?: string
  status: ExamStatus
  totalQuestions?: number
  questions?: string[]
  allowedUsers?: string[]
}

export interface LanguageTemplate {
  visibleCode: string
  hiddenDriver: string
}

export interface QuestionTemplates {
  cpp: LanguageTemplate
  python: LanguageTemplate
  java: LanguageTemplate
}

export interface QuestionExample {
  input: string
  output: string
  explanation?: string
}

export interface HiddenTestCase {
  input: string
  output: string
}

export interface Question {
  _id?: string
  id?: string
  title: string
  difficulty: Difficulty
  points: number
  task: string
  description: string
  constraints: string
  inputFormat: string
  outputFormat: string
  examples?: QuestionExample[]
  hiddenTestCases?: HiddenTestCase[]
  templates?: QuestionTemplates
}

export interface DashboardProblem extends Question {
  id: string
  xp: number
  testCasesTotal: number
  testCasesPassed: number
  score: number
}

export interface SubmissionCaseResult {
  id: string | number
  input?: string
  passed: boolean
  expected: string
  actual: string
  status?: {
    id: number
    description: string
  }
}

export interface SubmissionResult {
  passed: number
  total: number
  pointsEarned?: number
  cases?: SubmissionCaseResult[]
}

export interface LeaderboardEntry {
  _id?: string
  rollNo?: string
  username?: string
  fullName?: string
  score?: number
  totalScore?: number
}

export interface StagedUser {
  username: string
  fullName: string
  email: string
  phone: string
}
