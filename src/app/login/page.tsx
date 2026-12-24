import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Saffron Table — Staff login" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5EFE2] p-6 text-[#1B2F2A]">
      <div className="w-full max-w-sm rounded-[32px] bg-white p-8 shadow-sm">
        <h1 className="font-heading text-3xl font-bold">Saffron Table</h1>
        <p className="mt-1 text-sm text-[#1B2F2A]/65">Staff login</p>
        <LoginForm />
      </div>
    </main>
  );
}
