import { z } from "zod"
import { toast } from "sonner"
import { ConvexError } from "convex/values"

export interface HandleErrorParams {
  error: unknown
  setFieldErrors: (errors: Record<string, string>) => void
  setFormError: (error: string | null) => void
}

export function handleFormError({ error, setFieldErrors, setFormError }: HandleErrorParams) {
  if (error instanceof z.ZodError) {
    const errors: Record<string, string> = {}
    error.errors.forEach((err) => {
      if (err.path[0]) {
        errors[err.path[0] as string] = err.message
      }
    })
    setFieldErrors(errors)
    return
  }

  // Handle Convex or generic errors
  let message = "An unexpected error occurred."
  if (error instanceof ConvexError) {
    if (typeof error.data === "string") {
      message = error.data
    } else if (error.data && typeof error.data === "object" && "message" in error.data) {
      message = String(error.data.message)
    } else {
      message = JSON.stringify(error.data)
    }
  } else if (error instanceof Error) {
    message = error.message
  } else if (typeof error === "string") {
    message = error
  } else if (error && typeof error === "object" && "message" in error) {
    message = String((error as any).message)
  }

  // Make Convex errors user friendly
  // Strip out prefixes like "Uncaught Error:", "ConvexError:", "[CONVEX ...]", etc.
  let cleanMessage = message
    .replace(/\[CONVEX [^\]]+\]\s*/g, "") // Strip [CONVEX A(auth:signIn)] etc.
    .replace(/\[Request ID: [^\]]+\]\s*/g, "") // Strip [Request ID: ...]
    .replace(/Server Error\s*/gi, "") // Strip "Server Error"
    .replace(/Uncaught Error:\s*/gi, "")
    .replace(/ConvexError:\s*/gi, "")
    .replace(/Error:\s*/gi, "")
    .trim()

  // If there's a stack trace (starts with "at " or "Called by client"), take only the first line
  if (cleanMessage.includes("at ")) {
    cleanMessage = cleanMessage.split("at ")[0].trim()
  }
  if (cleanMessage.includes("Called by client")) {
    cleanMessage = cleanMessage.split("Called by client")[0].trim()
  }
  
  // Custom user-friendly rewrites
  if (cleanMessage.includes("already exists")) {
    cleanMessage = "An account with this email already exists."
  } else if (cleanMessage.includes("Invalid credentials") || cleanMessage.includes("Invalid password") || cleanMessage.includes("User not found")) {
    cleanMessage = "Invalid email or password."
  } else if (cleanMessage.includes("Missing environment variable JWT_PRIVATE_KEY")) {
    cleanMessage = "Authentication is not fully configured on the server."
  }

  const lowerMsg = cleanMessage.toLowerCase()

  // Route error to fields if possible
  if (lowerMsg.includes("first name")) {
    setFieldErrors({ firstName: cleanMessage })
  } else if (lowerMsg.includes("last name")) {
    setFieldErrors({ lastName: cleanMessage })
  } else if (lowerMsg.includes("organization name") || lowerMsg.includes("org name")) {
    setFieldErrors({ name: cleanMessage, orgName: cleanMessage })
  } else if (lowerMsg.includes("new email")) {
    setFieldErrors({ newEmail: cleanMessage, email: cleanMessage })
  } else if (lowerMsg.includes("password confirmation") || lowerMsg.includes("confirm password") || lowerMsg.includes("passwords do not match")) {
    setFieldErrors({ passwordConfirm: cleanMessage, confirmPassword: cleanMessage })
  } else if (lowerMsg.includes("current password")) {
    setFieldErrors({ currentPassword: cleanMessage })
  } else if (lowerMsg.includes("new password")) {
    setFieldErrors({ newPassword: cleanMessage })
  } else if (lowerMsg.includes("account with this email already exists") || lowerMsg.includes("email is already in use") || (lowerMsg.includes("email") && !lowerMsg.includes("password"))) {
    setFieldErrors({ email: cleanMessage, newEmail: cleanMessage })
  } else if (lowerMsg.includes("password") && !lowerMsg.includes("email")) {
    setFieldErrors({ password: cleanMessage, currentPassword: cleanMessage, newPassword: cleanMessage })
  } else if (lowerMsg.includes("terms")) {
    setFieldErrors({ hasAcceptedTerms: cleanMessage })
  } else if (lowerMsg.includes("code") || lowerMsg.includes("token")) {
    setFieldErrors({ code: cleanMessage })
  } else if (lowerMsg.includes("invalid email or password")) {
    setFormError(cleanMessage)
  } else if (lowerMsg.includes("httperror") || lowerMsg.includes("unhandled")) {
    // App wide / Critical error
    toast.error("A server error occurred. Please try again later.")
  } else {
    // Fallback to form error for other specific auth/form errors
    setFormError(cleanMessage)
  }
}

