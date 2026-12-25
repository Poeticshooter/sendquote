"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Landing page for the password-reset email link.
 *
 * /forgot-password sends resetPasswordForEmail with
 * redirectTo=/auth/callback?next=/update-password; the callback
 * exchanges the code for a (recovery) session and redirects here.
 * This route previously did not exist, so every reset link dead-ended.
 */
export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setHasSession(!!session);
    });
    // Recovery links that land directly here (implicit flow) arrive as a
    // PASSWORD_RECOVERY auth event with the session in the URL hash.
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setHasSession(true);
    });
    return () => listener.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    toast.success("Password updated. Please sign in with your new password.");
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 bg-background">
      <h1 className="sr-only">Set New Password</h1>
      <Card className="w-full max-w-sm bg-card border-border text-foreground">
        <CardHeader className="text-center">
          <Link href="/" className="mx-auto flex items-center justify-center gap-2 mb-4">
            <Image src="/logo-icon.svg" alt="SendQuote" width={36} height={36} className="mx-auto h-12 w-12" />
            <span className="text-xl font-bold text-foreground">SendQuote</span>
          </Link>
          <CardTitle className="text-2xl text-foreground">Set a new password</CardTitle>
          <CardDescription className="text-muted-foreground">
            {hasSession === false
              ? "This reset link is invalid or has expired. Request a new one."
              : "Choose a new password for your account"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasSession === false ? (
            <div className="text-center">
              <Link
                href="/forgot-password"
                className={buttonVariants({ variant: "outline", className: "border-border text-foreground/70 hover:bg-muted/50" })}
              >
                Request a new reset link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleUpdate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground/70">New password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/50"
                  placeholder="At least 8 characters"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm" className="text-foreground/70">Confirm new password</Label>
                <Input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  minLength={8}
                  className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/50"
                  placeholder="Repeat your new password"
                />
              </div>
              <Button
                type="submit"
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                disabled={loading || hasSession === null}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Password"
                )}
              </Button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Remember your password? <Link href="/login" className="text-primary hover:underline">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
