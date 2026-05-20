import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useAuthActions } from "@convex-dev/auth/react"
import { Eye, EyeOff, Key, Lock, Mail } from "lucide-react"
import { handleFormError } from "../../lib/handle-error"
import { z } from "zod"
import { toast } from "sonner"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@workspace/ui/components/card"

export const Route = createFileRoute("/_auth/reset-password")({
  component: ResetPasswordRoute,
})

const requestSchema = z.object({
  email: z.string().email("Invalid email address"),
})

const verifySchema = z.object({
  code: z.string().min(1, "Reset code is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
})

function ResetPasswordRoute() {
  const { signIn } = useAuthActions()
  const navigate = useNavigate()
  const [step, setStep] = useState<"request" | "verify">("request")
  const [email, setEmail] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  async function handleRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setFormError(null)
    const formData = new FormData(event.currentTarget)
    const emailInput = formData.get("email") as string

    try {
      requestSchema.parse({ email: emailInput })
      await signIn("password", { email: emailInput, flow: "reset" })
      setEmail(emailInput)
      setStep("verify")
      toast.success("Password reset code sent to your email.")
    } catch (error) {
      handleFormError({ error, setFieldErrors, setFormError })
    }
  }

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setFormError(null)
    const formData = new FormData(event.currentTarget)
    const code = formData.get("code") as string
    const newPassword = formData.get("newPassword") as string

    try {
      verifySchema.parse({ code, newPassword })
      await signIn("password", { email, code, newPassword, flow: "reset-verification" })
      toast.success("Password successfully reset!")
      navigate({ to: "/login" })
    } catch (error) {
      handleFormError({ error, setFieldErrors, setFormError })
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Reset Password</CardTitle>
          <CardDescription>
            {step === "request"
              ? "Enter your email address to receive a reset code."
              : "Enter the code sent to your email and your new password."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === "request" ? (
            <form id="reset-request-form" onSubmit={handleRequest} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="email" name="email" type="email" placeholder="john@example.com" className="pl-9" />
                </div>
                {fieldErrors.email && <p className="text-sm font-medium text-destructive">{fieldErrors.email}</p>}
              </div>
            </form>
          ) : (
            <form id="reset-verify-form" onSubmit={handleVerify} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Reset Code</Label>
                <div className="relative">
                  <Key className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="code" name="code" placeholder="123456" className="pl-9" />
                </div>
                {fieldErrors.code && <p className="text-sm font-medium text-destructive">{fieldErrors.code}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="newPassword"
                    name="newPassword"
                    type={showPassword ? "text" : "password"}
                    className="pl-9 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.newPassword && <p className="text-sm font-medium text-destructive">{fieldErrors.newPassword}</p>}
              </div>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          {formError && <p className="text-sm font-medium text-destructive w-full text-center">{formError}</p>}
          {step === "request" ? (
            <Button type="submit" form="reset-request-form" className="w-full">
              Send Reset Code
            </Button>
          ) : (
            <Button type="submit" form="reset-verify-form" className="w-full">
              Reset Password
            </Button>
          )}
          <Link to="/login" className={buttonVariants({ variant: "ghost", className: "w-full" })}>
            Back to Login
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
