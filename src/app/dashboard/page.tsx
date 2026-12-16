import { Suspense } from "react";
import { redirect } from "next/navigation";
import Dashboard from "@/components/Dashboard";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center text-xs font-bold text-brand-500">
          Memuat Dashboard...
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
