import type { Metadata } from "next";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Parosa — Dashboard" };

// One shared shell for every dashboard section. The section shown comes from the address
// (/dashboard, /dashboard/live-orders, /dashboard/menu, /dashboard/tables).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Applies a saved dark theme before the first paint. */}
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("parosa-theme")==="dark")document.documentElement.classList.add("dash-dark")}catch(e){}` }} />
      <DashboardView />
      {children}
    </>
  );
}
