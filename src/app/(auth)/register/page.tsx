export const dynamic = "force-dynamic";
import { RegisterForm } from "@/components/auth/register-form";
import { googleEnabled } from "@/lib/auth";

export const metadata = { title: "Sign up", description: "Create your free SocialHub account — share stories, chat with friends and join groups.", alternates: { canonical: "/register" } };

export default function RegisterPage() {
  return <RegisterForm googleEnabled={googleEnabled} />;
}
