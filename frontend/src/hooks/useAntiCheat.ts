import { useEffect, useRef, useState } from "react"

export function useAntiCheat() {
  const [isFullscreen, setIsFullscreen] = useState(true)
  const [tabSwitchCount, setTabSwitchCount] = useState(0)
  const lastViolationAtRef = useRef(0)

  useEffect(() => {
    const registerViolation = (reason: string) => {
      const now = Date.now()
      if (now - lastViolationAtRef.current < 1200) {
        return
      }
      lastViolationAtRef.current = now
      setTabSwitchCount((prev) => prev + 1)
      console.warn(`Anti-cheat violation detected: ${reason}`)
    }

    const handleContextMenu = (e: MouseEvent) => e.preventDefault()

    const handleClipboard = (e: ClipboardEvent) => {
      e.preventDefault()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        const forbiddenKeys = ["c", "v", "x", "s", "p"]
        if (forbiddenKeys.includes(e.key.toLowerCase())) {
          e.preventDefault()
        }
      }
      if (e.key === "F12") {
        e.preventDefault()
      }
    }

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        registerViolation("tab switched or minimized")
      }
    }

    const handleWindowBlur = () => {
      registerViolation("window lost focus")
    }

    document.addEventListener("contextmenu", handleContextMenu)
    document.addEventListener("copy", handleClipboard)
    document.addEventListener("cut", handleClipboard)
    document.addEventListener("paste", handleClipboard)
    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("fullscreenchange", handleFullscreenChange)
    document.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("blur", handleWindowBlur)

    if (!document.fullscreenElement) {
      setIsFullscreen(false)
    }

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu)
      document.removeEventListener("copy", handleClipboard)
      document.removeEventListener("cut", handleClipboard)
      document.removeEventListener("paste", handleClipboard)
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener("blur", handleWindowBlur)
    }
  }, [])

  const enforceFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .catch((err) => console.error("Fullscreen blocked:", err))
    }
  }

  return { isFullscreen, enforceFullscreen, tabSwitchCount }
}
