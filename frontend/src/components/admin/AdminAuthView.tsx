import { type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircleIcon, ShieldCheckIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { APP_CONFIG } from "@/lib/config"

interface AdminAuthViewProps {
  adminId: string
  adminPassword: string
  authLoading: boolean
  authError: string
  onAdminIdChange: (value: string) => void
  onAdminPasswordChange: (value: string) => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
}

export function AdminAuthView({
  adminId,
  adminPassword,
  authLoading,
  authError,
  onAdminIdChange,
  onAdminPasswordChange,
  onSubmit,
}: AdminAuthViewProps) {
  const navigate = useNavigate()

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-md flex-col gap-6">
        <Tabs
          value="admin"
          onValueChange={(value) => {
            if (value === "participant") navigate("/login")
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
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <CardTitle>Admin Portal Login</CardTitle>
              <CardDescription>
                Authorized personnel only. Enter your admin credentials.
              </CardDescription>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-muted/60 text-primary">
              <ShieldCheckIcon className="size-5" />
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="flex flex-col gap-5">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="adminId">Admin ID</FieldLabel>
                  <Input
                    id="adminId"
                    type="text"
                    required
                    value={adminId}
                    onChange={(e) => onAdminIdChange(e.target.value)}
                    className="font-mono"
                    placeholder="Enter Admin ID"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="adminPassword">Passcode</FieldLabel>
                  <Input
                    id="adminPassword"
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => onAdminPasswordChange(e.target.value)}
                    className="font-mono"
                    placeholder="Enter passcode"
                  />
                </Field>
              </FieldGroup>

              {authError && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{authError}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={authLoading}
                className="w-full font-bold"
              >
                {authLoading ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Verifying...
                  </>
                ) : (
                  "Access Control Panel"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
