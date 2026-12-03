import axios from "axios"
import { APP_CONFIG } from "@/lib/config"
import type {
  AdminLoginResponse,
  ApiResponse,
  AssessmentSummary,
  LeaderboardEntry,
  LoginResponse,
  Question,
  QuestionTemplates,
  StagedUser,
  SubmissionResult,
  SupportedLanguage,
  VerifyTokenResponse,
} from "@/types/assessment"

const api = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl,
  headers: { "Content-Type": "application/json" },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const verifyToken = async (): Promise<VerifyTokenResponse> => {
  try {
    const response = await api.get<VerifyTokenResponse>("/auth/verify")
    return response.data
  } catch {
    return { success: false, verified: false }
  }
}

export const loginUser = async (
  username: string,
  password: string
): Promise<LoginResponse> => {
  const response = await api.post<LoginResponse>("/auth/login", {
    username,
    password,
  })
  if (response.data.success && response.data.token) {
    localStorage.setItem("token", response.data.token)
  }
  return response.data
}

export const loginAdmin = async (
  adminId: string,
  password: string
): Promise<AdminLoginResponse> => {
  const response = await api.post<AdminLoginResponse>("/auth/admin/login", {
    adminId,
    password,
  })
  if (response.data.success && response.data.token) {
    localStorage.setItem("token", response.data.token)
  }
  return response.data
}

export interface QuestionPayload {
  title: string
  difficulty: string
  points: number
  task: string
  description: string
  constraints: string
  inputFormat: string
  outputFormat: string
  examples: unknown[]
  hiddenTestCases: unknown[]
  templates: QuestionTemplates
}

export const addQuestion = async (
  questionData: QuestionPayload
): Promise<ApiResponse & { questionId?: string }> => {
  const response = await api.post("/questions/create", questionData)
  return response.data
}

export const fetchAllQuestions = async (): Promise<ApiResponse<Question[]>> => {
  const response = await api.get("/questions/all")
  return response.data
}

export const fetchAllQuestionsFull = async (): Promise<
  ApiResponse<Question[]>
> => {
  const response = await api.get("/questions/all/full")
  return response.data
}

export interface QuestionProgressItem {
  id?: string
  _id?: string
  testCasesTotal?: number
  testCasesPassed?: number
  xp?: number
  score?: number
  bestPoints?: number
}

export const fetchAllQuestionsOfUsername = async (
  username: string,
  assessmentId: string
): Promise<ApiResponse<QuestionProgressItem[]>> => {
  const response = await api.get(
    `/questions/all/with-progress?username=${encodeURIComponent(username)}&assessmentId=${encodeURIComponent(assessmentId)}`
  )
  return response.data
}

export const fetchQuestionById = async (
  id: string
): Promise<ApiResponse<Question>> => {
  const response = await api.get(`/questions/${id}`)
  return response.data
}

export const updateQuestion = async (
  id: string,
  questionData: QuestionPayload
): Promise<ApiResponse> => {
  const response = await api.put(`/questions/${id}`, questionData)
  return response.data
}

export const removeQuestion = async (id: string): Promise<ApiResponse> => {
  const response = await api.delete(`/questions/${id}`)
  return response.data
}

export interface AssessmentPayload {
  title: string
  duration: number
  selectedProblems: string[]
  users: StagedUser[]
}

export const createAssessment = async (
  payload: AssessmentPayload
): Promise<ApiResponse> => {
  const response = await api.post("/assessments/create", payload)
  return response.data
}

export const updateAssessment = async (
  id: string,
  payload: AssessmentPayload
): Promise<ApiResponse> => {
  const response = await api.put(`/assessments/${id}`, payload)
  return response.data
}

export const fetchLeaderboard = async (): Promise<
  ApiResponse<LeaderboardEntry[]>
> => {
  const response = await api.get("/leaderboard")
  return response.data
}

export const fetchAssessments = async (): Promise<
  ApiResponse<AssessmentSummary[]>
> => {
  const response = await api.get("/assessments/all")
  return response.data
}

export const fetchAssessmentById = async (
  id: string
): Promise<ApiResponse<AssessmentSummary>> => {
  const response = await api.get(`/assessments/${id}`)
  return response.data
}

export const fetchQuestionsByAssessmentId = async (
  id: string
): Promise<ApiResponse<{ questions: Question[] }>> => {
  const response = await api.get(`/assessments/${id}/questions`)
  return response.data
}

export const startAssessment = async (
  id: string,
  status: string
): Promise<ApiResponse> => {
  const response = await api.put(`/assessments/${id}/status/${status}`)
  return response.data
}

export const deleteAssessment = async (id: string): Promise<ApiResponse> => {
  const response = await api.delete(`/assessments/${id}`)
  return response.data
}

export interface SubmitCodePayload {
  questionId: string
  language: SupportedLanguage
  code: string
  type: "run" | "submit"
  username: string
}

export const submitUserCode = async (
  payload: SubmitCodePayload
): Promise<ApiResponse<SubmissionResult>> => {
  const response = await api.post("/submissions/submit", payload)
  return response.data
}

export default api
