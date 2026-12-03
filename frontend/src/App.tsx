import { Navigate, Route, Routes } from "react-router-dom"
import { ThemeToggle } from "@/components/ThemeToggle"
import AdminPage from "@/pages/AdminPage"
import DashboardPage from "@/pages/DashboardPage"
import EditorPage from "@/pages/EditorPage"
import LoginPage from "@/pages/LoginPage"
import WaitingPage from "@/pages/WaitingPage"

export function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<WaitingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/editor/:id" element={<EditorPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ThemeToggle />
    </>
  )
}

export default App
