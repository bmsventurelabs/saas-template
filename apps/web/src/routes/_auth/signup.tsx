import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState, useEffect } from "react"
import { useConvexAuth } from "convex/react"
import { useAuthActions } from "@convex-dev/auth/react"
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react"
import { handleFormError } from "../../lib/handle-error"
import { z } from "zod"
import { toast } from "sonner"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@workspace/ui/components/card"

export const Route = createFileRoute("/_auth/signup")({
  component: SignupRoute,
})

const signupSchema = z.object({
  firstName: z.string().min(1, "First Name is required"),
  lastName: z.string().min(1, "Last Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  hasAcceptedTerms: z.boolean().refine((val) => val === true, "You must accept the terms and conditions"),
})

function SignupRoute() {
  const { isAuthenticated, isLoading } = useConvexAuth()
  const { signIn } = useAuthActions()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      navigate({ to: "/" })
    }
  }, [isAuthenticated, isLoading, navigate])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setFormError(null)
    const formData = new FormData(event.currentTarget)
    const email = formData.get("email") as string
    const password = formData.get("password") as string
    const firstName = formData.get("firstName") as string
    const lastName = formData.get("lastName") as string
    const hasAcceptedTerms = formData.get("hasAcceptedTerms") === "on"

    try {
      signupSchema.parse({ firstName, lastName, email, password, hasAcceptedTerms })
      await signIn("password", {
        email,
        password,
        firstName,
        lastName,
        hasAcceptedTerms,
        flow: "signUp",
      })
      toast.success("Account created successfully!")
      navigate({ to: "/" })
    } catch (error) {
      handleFormError({ error, setFieldErrors, setFormError })
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create an Account</CardTitle>
          <CardDescription>Fill in the details to create an account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form id="signup-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="firstName" name="firstName" placeholder="John" className="pl-9" />
                </div>
                {fieldErrors.firstName && <p className="text-sm font-medium text-destructive">{fieldErrors.firstName}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="lastName" name="lastName" placeholder="Doe" className="pl-9" />
                </div>
                {fieldErrors.lastName && <p className="text-sm font-medium text-destructive">{fieldErrors.lastName}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="email" name="email" type="email" placeholder="john@example.com" className="pl-9" />
              </div>
              {fieldErrors.email && <p className="text-sm font-medium text-destructive">{fieldErrors.email}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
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
              {fieldErrors.password && <p className="text-sm font-medium text-destructive">{fieldErrors.password}</p>}
            </div>
            <div className="flex flex-col space-y-2 pt-2">
              <div className="flex items-center space-x-2">
                <Checkbox id="hasAcceptedTerms" name="hasAcceptedTerms" />
                <Label htmlFor="hasAcceptedTerms" className="text-sm">
                  I accept the{" "}
                  <Link to="/terms" className="text-primary hover:underline">
                    Terms and Conditions
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy" className="text-primary hover:underline">
                    Privacy Policy
                  </Link>
                </Label>
              </div>
              {fieldErrors.hasAcceptedTerms && <p className="text-sm font-medium text-destructive">{fieldErrors.hasAcceptedTerms}</p>}
            </div>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          {formError && <p className="text-sm font-medium text-destructive w-full text-center">{formError}</p>}
          <Button type="submit" form="signup-form" className="w-full">
            Sign Up
          </Button>
          <Link to="/login" className={buttonVariants({ variant: "ghost", className: "w-full" })}>
            Already have an account? Login
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
