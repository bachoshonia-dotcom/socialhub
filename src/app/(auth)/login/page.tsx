export const dynamic = "force-dynamic";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { googleEnabled } from "@/lib/auth";

export const metadata = { title: "Log in", alternates: { canonical: "/login" } };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
