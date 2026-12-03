import { AlertTriangleIcon, ClockIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

interface FullscreenGuardProps {
  isFullscreen: boolean
  onReturnToFullscreen: () => void
  timeExpired?: boolean
}

export function FullscreenGuard({
  isFullscreen,
  onReturnToFullscreen,
  timeExpired = false,
}: FullscreenGuardProps) {
  if (!isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 p-6 text-foreground backdrop-blur-md">
        <div className="mb-6 flex size-20 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <AlertTriangleIcon className="size-10" />
        </div>
        <h1 className="mb-3 text-center text-3xl font-black tracking-tight sm:text-4xl">
          FULLSCREEN EXITED
        </h1>
        <p className="mb-8 max-w-xl text-center text-base text-muted-foreground sm:text-lg">
          You have exited the secure exam environment. Leaving fullscreen is a
          violation of the exam rules. Please return to fullscreen immediately
          to continue your assessment.
        </p>
        <Button
          size="lg"
          variant="destructive"
          className="h-12 px-8 text-base font-bold"
          onClick={onReturnToFullscreen}
        >
          Return to Exam
        </Button>
      </div>
    )
  }

  if (timeExpired) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 p-6 text-foreground backdrop-blur-md">
        <div className="mb-6 flex size-20 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <ClockIcon className="size-10" />
        </div>
        <h1 className="mb-3 text-center text-3xl font-black tracking-tight sm:text-4xl">
          TIME&apos;S UP
        </h1>
        <p className="mb-8 max-w-xl text-center text-base text-muted-foreground sm:text-lg">
          Your assessment time has expired. Your exam has been locked and you
          are being redirected to the login screen.
        </p>
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Spinner />
          <span>Redirecting...</span>
        </div>
      </div>
    )
  }

  return null
}
