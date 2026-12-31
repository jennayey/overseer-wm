import { safeNextPath, authConfigured } from "@overseer/auth"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"

export const metadata = { title: "Log in · Dashboard" }

const MESSAGES: Record<string, string> = {
  wrong: "That password is not right. Try again.",
  setup: "Login is not set up yet. Add OVERSEER_PASSWORD to the environment variables.",
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams
  const next = safeNextPath(typeof params.next === "string" ? params.next : null)
  const errorKey = !authConfigured() ? "setup" : typeof params.error === "string" ? params.error : ""
  const error = MESSAGES[errorKey]

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Dashboard</CardTitle>
          <CardDescription>Enter the team password to continue.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/api/login" method="post" className="grid gap-4">
            <input type="hidden" name="next" value={next} />
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                autoFocus
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
            {error ? (
              <p id="login-error" role="alert" className="text-sm font-medium">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full">
              Log in
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
