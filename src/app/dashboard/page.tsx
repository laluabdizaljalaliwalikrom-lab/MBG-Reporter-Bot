import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#111827] flex items-center justify-center text-xs font-bold text-[#4e73df]">
          Memuat Dashboard...
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
