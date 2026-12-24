import type { Metadata } from "next";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Parosa — Staff login" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5EFE2] p-6 text-[#1B2F2A]">
      <div className="w-full max-w-sm rounded-[32px] bg-white p-8 shadow-sm">
        <BrandLogo className="mb-3 size-14" />
        <h1 className="font-heading text-3xl font-bold">Parosa</h1>
        <p className="mt-1 text-sm text-[#1B2F2A]/65">Staff login</p>
        <LoginForm />
      </div>
    </main>
  );
}
