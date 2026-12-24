import type { Metadata } from "next";
import { AuthScreen } from "../login/auth-screen";

export const metadata: Metadata = { title: "Parosa — Create account" };

export default function SignupPage() {
  return <AuthScreen mode="signup" />;
}
