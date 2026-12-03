import type { Metadata } from "next";
import Link from "next/link";
import { contactEmail } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for using SocialHub.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const email = contactEmail();
  return (
    <article className="space-y-6 [&_a]:text-brand [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-extrabold">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 3, 2026</p>
      </header>
      <p>By creating an account or using SocialHub you agree to these terms. If you don&apos;t agree, please don&apos;t use the service.</p>

      <h2 className="font-display text-xl font-bold">Your account</h2>
      <ul>
        <li>You must be at least 13 years old (or the minimum age in your country).</li>
        <li>Use your real name and keep your password secure. You&apos;re responsible for activity on your account.</li>
        <li>You can delete your account at any time — see the <Link href="/privacy#deletion">Privacy Policy</Link>.</li>
      </ul>

      <h2 className="font-display text-xl font-bold">Your content</h2>
      <p>You own what you post. You give SocialHub permission to store, display and deliver it to the audience you choose, only to operate the service. This permission ends when you delete the content or your account.</p>

      <h2 className="font-display text-xl font-bold">Zero tolerance for abuse</h2>
      <p>Don&apos;t post or send content that is illegal, sexually exploits anyone, harasses, threatens or bullies people, promotes hate or violence, infringes someone else&apos;s rights, or is spam or a scam. We have no tolerance for objectionable content or abusive users.</p>
      <ul>
        <li>Report a post with the <b>Report</b> option in its menu; block anyone from their profile.</li>
        <li>We review reports within 24 hours, remove content that breaks these rules and suspend the accounts responsible.</li>
      </ul>

      <h2 className="font-display text-xl font-bold">The service</h2>
      <p>SocialHub is provided &quot;as is&quot;. We may change or discontinue features, and we may suspend accounts that break these terms. To the extent permitted by law, we aren&apos;t liable for indirect or consequential losses.</p>

      <h2 className="font-display text-xl font-bold">Contact</h2>
      <p><a href={`mailto:${email}`}>{email}</a></p>
    </article>
  );
}
