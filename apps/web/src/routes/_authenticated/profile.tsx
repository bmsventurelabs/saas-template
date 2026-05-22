import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useAction, useMutation, useQuery } from "convex/react"
import { useAuthActions } from "@convex-dev/auth/react"
import { api } from "../../../../../convex/_generated/api"
import { useState, useRef, useEffect } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { handleFormError } from "../../lib/handle-error"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@workspace/ui/components/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Loader2, Upload, LogOut, Mail, Key, Bell, User, Eye, EyeOff } from "lucide-react"

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
})

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
})

const emailSchema = z.object({
  newEmail: z.string().email("Invalid email address"),
  passwordConfirm: z.string().min(1, "Password confirmation is required"),
})

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Confirm password is required"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
})

function ProfilePage() {
  const user = useQuery(api.users.viewer)
  const updateProfile = useMutation(api.users.updateProfile)
  const updateNotifications = useMutation(api.users.updateNotifications)
  const generateUploadUrl = useMutation(api.users.generateUploadUrl)

  const changePassword = useAction(api.authActions.changePassword)
  const changeEmail = useAction(api.authActions.changeEmail)

  const { signOut } = useAuthActions()
  const navigate = useNavigate()

  const fileInputRef = useRef<HTMLInputElement>(null)

  // States for Profile Tab
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({})
  const [profileFormError, setProfileFormError] = useState<string | null>(null)

  // States for Credentials Tab (Email Form)
  const [newEmail, setNewEmail] = useState("")
  const [emailPasswordConfirm, setEmailPasswordConfirm] = useState("")
  const [showEmailPassword, setShowEmailPassword] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({})
  const [emailFormError, setEmailFormError] = useState<string | null>(null)

  // States for Credentials Tab (Password Form)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({})
  const [passwordFormError, setPasswordFormError] = useState<string | null>(null)

  // States for Preferences Tab
  const [marketingEmails, setMarketingEmails] = useState(true)
  const [securityEmails, setSecurityEmails] = useState(true)
  const [activityEmails, setActivityEmails] = useState(true)
  const [prefSaving, setPrefSaving] = useState(false)

  // Load initial user data
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "")
      setLastName(user.lastName || "")
      setMarketingEmails(user.marketingEmails !== false) // default true
      setSecurityEmails(user.securityEmails !== false) // default true
      setActivityEmails(user.activityEmails !== false) // default true
    }
  }, [user])

  if (!user) {
    return (
      <div className="flex h-[50vh] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  const initials = `${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}`

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setAvatarFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    } else {
      setAvatarPreview(null)
    }
  }

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileErrors({})
    setProfileFormError(null)
    setProfileLoading(true)

    try {
      profileSchema.parse({ firstName, lastName })

      let imageStorageId = user.image || undefined

      // Handle avatar upload if selected
      if (avatarFile) {
        const postUrl = await generateUploadUrl()
        const result = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": avatarFile.type },
          body: avatarFile,
        })
        if (!result.ok) throw new Error("Failed to upload avatar image")
        const { storageId } = await result.json()
        imageStorageId = storageId
      }

      await updateProfile({
        firstName,
        lastName,
        image: imageStorageId,
      })

      setAvatarFile(null)
      setAvatarPreview(null)
      toast.success("Profile updated successfully")
    } catch (err) {
      handleFormError({
        error: err,
        setFieldErrors: setProfileErrors,
        setFormError: setProfileFormError,
      })
    } finally {
      setProfileLoading(false)
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailErrors({})
    setEmailFormError(null)
    setEmailLoading(true)

    try {
      emailSchema.parse({ newEmail, passwordConfirm: emailPasswordConfirm })
      await changeEmail({ newEmail, passwordConfirm: emailPasswordConfirm })

      setNewEmail("")
      setEmailPasswordConfirm("")
      setShowEmailPassword(false)
      toast.success("Login email changed successfully!")
    } catch (err) {
      handleFormError({
        error: err,
        setFieldErrors: setEmailErrors,
        setFormError: setEmailFormError,
      })
    } finally {
      setEmailLoading(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordErrors({})
    setPasswordFormError(null)
    setPasswordLoading(true)

    try {
      passwordSchema.parse({ currentPassword, newPassword, confirmPassword })
      await changePassword({ currentPassword, newPassword })

      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
      toast.success("Password changed successfully!")
    } catch (err) {
      handleFormError({
        error: err,
        setFieldErrors: setPasswordErrors,
        setFormError: setPasswordFormError,
      })
    } finally {
      setPasswordLoading(false)
    }
  }

  const handlePrefChange = async (type: "marketing" | "security" | "activity", value: boolean) => {
    setPrefSaving(true)
    const nextPrefs = {
      marketingEmails: type === "marketing" ? value : marketingEmails,
      securityEmails: type === "security" ? value : securityEmails,
      activityEmails: type === "activity" ? value : activityEmails,
    }

    if (type === "marketing") setMarketingEmails(value)
    if (type === "security") setSecurityEmails(value)
    if (type === "activity") setActivityEmails(value)

    try {
      await updateNotifications(nextPrefs)
      toast.success("Preferences updated and saved")
    } catch (err) {
      console.error(err)
      toast.error("Failed to save notification preferences")
    } finally {
      setPrefSaving(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut()
      toast.success("Logged out successfully")
      navigate({ to: "/login" })
    } catch (err) {
      console.error(err)
      toast.error("Failed to log out")
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text">
          Profile
        </h1>
        <p className="text-muted-foreground text-sm md:text-base">
          Manage your personal information and account preferences.
        </p>
      </div>

      {/* Tabs System */}
      <Tabs defaultValue="profile" orientation="vertical" className="flex flex-col md:flex-row gap-8 items-start w-full">
        <TabsList className="min-w-[180px]">
          <TabsTrigger value="profile">
            <User className="size-4" />
            <span>Profile Info</span>
          </TabsTrigger>
          <TabsTrigger value="email">
            <Mail className="size-4" />
            <span>Change Email</span>
          </TabsTrigger>
          <TabsTrigger value="password">
            <Key className="size-4" />
            <span>Change Password</span>
          </TabsTrigger>
          <TabsTrigger value="preferences">
            <Bell className="size-4" />
            <span>Preferences</span>
          </TabsTrigger>
        </TabsList>

        <div className="flex-1 w-full space-y-6">
          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            {/* User Info Card */}
            <Card className="shadow-md bg-card/60 backdrop-blur-md">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative group">
                    <Avatar className="h-16 w-16 border-2 border-primary/20 ring-offset-background group-hover:opacity-85 transition-opacity">
                      <AvatarImage src={avatarPreview || user.image} alt={user.firstName} />
                      <AvatarFallback className="text-xl bg-gradient-to-tr from-primary/10 to-primary/30 text-primary font-semibold">{initials}</AvatarFallback>
                    </Avatar>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-foreground">{user.firstName} {user.lastName}</h2>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <Button variant="outline" onClick={handleLogout} className="w-fit gap-2 border-destructive/20 hover:bg-destructive/10 hover:text-destructive hover:border-destructive transition-colors duration-200">
                  <LogOut className="h-4 w-4" />
                  Log out
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Personal Details</CardTitle>
                <CardDescription>Manage your basic account identity and public-facing avatar photo.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleProfileSubmit} className="space-y-6">
                  <div className="flex flex-col items-center justify-center gap-3 border rounded-2xl border-dashed border-muted-foreground/20 p-2">
                    <div className="relative group mb-3">
                      <Avatar className="h-24 w-24 border-4 border-background shadow-md">
                        <AvatarImage src={avatarPreview || user.image} alt={user.firstName} />
                        <AvatarFallback className="text-3xl bg-muted text-muted-foreground font-semibold">{initials}</AvatarFallback>
                      </Avatar>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer"
                      >
                        <Upload className="h-6 w-6 text-white" />
                      </button>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      Choose Photo
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2">JPG, PNG or GIF. Max size 2MB.</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Jane"
                      />
                      {profileErrors.firstName && (
                        <p className="text-sm font-medium text-destructive">{profileErrors.firstName}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Doe"
                      />
                      {profileErrors.lastName && (
                        <p className="text-sm font-medium text-destructive">{profileErrors.lastName}</p>
                      )}
                    </div>
                  </div>

                  {profileFormError && (
                    <p className="text-sm font-medium text-destructive mb-4">{profileFormError}</p>
                  )}
                  <Button type="submit" disabled={profileLoading} className="w-full sm:w-fit gap-2">
                    {profileLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Email Tab */}
          <TabsContent value="email" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Change Email Address</CardTitle>
                <CardDescription>Update the primary email address used to log into your account.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="newEmail">New Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="newEmail"
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="jane.doe@example.com"
                        className="pl-9"
                      />
                    </div>
                    {emailErrors.newEmail && (
                      <p className="text-sm font-medium text-destructive">{emailErrors.newEmail}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="emailPasswordConfirm">Confirm Password</Label>
                    <div className="relative">
                      <Key className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="emailPasswordConfirm"
                        type={showEmailPassword ? "text" : "password"}
                        value={emailPasswordConfirm}
                        onChange={(e) => setEmailPasswordConfirm(e.target.value)}
                        placeholder="Enter your current password"
                        className="pl-9 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmailPassword(!showEmailPassword)}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
                      >
                        {showEmailPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {emailErrors.passwordConfirm && (
                      <p className="text-sm font-medium text-destructive">{emailErrors.passwordConfirm}</p>
                    )}
                  </div>

                  {emailFormError && (
                    <p className="text-sm font-medium text-destructive">{emailFormError}</p>
                  )}

                  <Button type="submit" disabled={emailLoading} className="w-full sm:w-fit gap-2">
                    {emailLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Update Email
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Password Tab */}
          <TabsContent value="password" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Change Password</CardTitle>
                <CardDescription>Ensure your account is protected by updating your security password.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <div className="relative">
                      <Key className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pl-9 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {passwordErrors.currentPassword && (
                      <p className="text-sm font-medium text-destructive">{passwordErrors.currentPassword}</p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <div className="relative">
                        <Key className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 8 characters"
                          className="pl-9 pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      {passwordErrors.newPassword && (
                        <p className="text-sm font-medium text-destructive">{passwordErrors.newPassword}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <div className="relative">
                        <Key className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="pl-9 pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      {passwordErrors.confirmPassword && (
                        <p className="text-sm font-medium text-destructive">{passwordErrors.confirmPassword}</p>
                      )}
                    </div>
                  </div>

                  {passwordFormError && (
                    <p className="text-sm font-medium text-destructive">{passwordFormError}</p>
                  )}

                  <Button type="submit" disabled={passwordLoading} className="w-full sm:w-fit gap-2">
                    {passwordLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Change Password
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
                <CardDescription>Tailor your notification settings. All changes are saved automatically in the database.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Marketing Switch */}
                <div className="flex flex-row items-center justify-between rounded-xl border p-4 hover:bg-muted/10 transition-colors duration-200">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="marketing-switch" className="text-base font-semibold">Marketing & Announcements</Label>
                    <p className="text-sm text-muted-foreground">Receive promotional offers, feature announcements, and general newsletters.</p>
                  </div>
                  <Switch
                    id="marketing-switch"
                    checked={marketingEmails}
                    onCheckedChange={(checked) => handlePrefChange("marketing", checked)}
                    disabled={prefSaving}
                  />
                </div>

                {/* Security Switch */}
                <div className="flex flex-row items-center justify-between rounded-xl border p-4 hover:bg-muted/10 transition-colors duration-200">
                  <div className="space-y-0.5 pr-4">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="security-switch" className="text-base font-semibold">Security Notifications</Label>
                      <span className="inline-flex items-center rounded-md bg-green-500/10 px-1.5 py-0.5 text-xs font-medium text-green-700 dark:bg-green-500/20 dark:text-green-400">Recommended</span>
                    </div>
                    <p className="text-sm text-muted-foreground">Receive critical alerts regarding logins, password changes, and account recovery.</p>
                  </div>
                  <Switch
                    id="security-switch"
                    checked={securityEmails}
                    onCheckedChange={(checked) => handlePrefChange("security", checked)}
                    disabled={prefSaving}
                  />
                </div>

                {/* Activity Switch */}
                <div className="flex flex-row items-center justify-between rounded-xl border p-4 hover:bg-muted/10 transition-colors duration-200">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="activity-switch" className="text-base font-semibold">Organization Activity</Label>
                    <p className="text-sm text-muted-foreground">Get notified when team members join, assign roles, or perform billing changes.</p>
                  </div>
                  <Switch
                    id="activity-switch"
                    checked={activityEmails}
                    onCheckedChange={(checked) => handlePrefChange("activity", checked)}
                    disabled={prefSaving}
                  />
                </div>

                {prefSaving && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground pl-1 animate-pulse">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving updates to database...
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
