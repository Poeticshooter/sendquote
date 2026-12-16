import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldX, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

// Admin access is an operator privilege, not a paid-plan feature.
// It is checked on the server against ADMIN_EMAILS, matching
// /api/admin/stats, so a Pro/Enterprise customer cannot reach these pages.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = adminEmails.length > 0 &&
    adminEmails.includes(user.email?.toLowerCase() || "");

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 mb-6">
          <ShieldX className="h-8 w-8 text-red-400" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">Access Restricted</h2>
        <p className="text-muted-foreground max-w-md mb-8">
          This area is for SendQuote operators only.
        </p>
        <Link href="/dashboard">
          <Button variant="outline" className="border-border">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
