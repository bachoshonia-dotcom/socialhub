import type { Metadata } from "next";
import { contactEmail } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What SocialHub collects, why, who processes it and how to delete your account.",
  alternates: { canonical: "/privacy" },
};

const UPDATED = "December 3, 2026";

export default function PrivacyPage() {
  const email = contactEmail();
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-extrabold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: {UPDATED}</p>
      </header>

      <p>SocialHub (&quot;we&quot;) runs the SocialHub website and the SocialHub apps for iOS and Android. This policy explains what we collect, why, and the choices you have.</p>

      <Section title="What we collect">
        <ul>
          <li><b>Account:</b> name, email, password (stored only as a bcrypt hash), birthday, gender, and — if you use Google sign-in — your Google account ID.</li>
          <li><b>Content you create:</b> posts, photos and videos, stories, comments, reactions, messages, groups, events, marketplace listings and profile details.</li>
          <li><b>Connections:</b> friends, follows, blocks and friend requests.</li>
          <li><b>Device data (apps):</b> a push-notification token, if you allow notifications. Photos and the camera are accessed only when you choose to attach media.</li>
          <li><b>Technical data:</b> when you were last active (to show the online dot to friends) and standard server logs.</li>
        </ul>
        <p>We do not sell your data, show third-party ads, or use tracking cookies. The only cookie is the sign-in session cookie.</p>
      </Section>

      <Section title="How we use it">
        <ul>
          <li>To run the service: show your content to the audience you choose (Public, Friends or Only me), deliver messages and notifications.</li>
          <li>To keep SocialHub safe: rate limiting, reviewing reported content, suspending accounts that break the Terms.</li>
        </ul>
      </Section>

      <Section title="Who processes it">
        <p>We use these providers to host and deliver the service, under their data-processing terms:</p>
        <ul>
          <li><b>Supabase</b> — database hosting</li>
          <li><b>Vercel</b> — website and API hosting</li>
          <li><b>Cloudinary</b> — storage and delivery of photos and videos</li>
          <li><b>Pusher</b> — real-time delivery of messages and notifications</li>
          <li><b>Expo</b> (with Apple Push Notification service and Firebase Cloud Messaging) — push notifications</li>
          <li><b>Google</b> — only if you choose &quot;Continue with Google&quot;</li>
        </ul>
      </Section>

      <Section title="Your choices">
        <ul>
          <li>Edit your profile and the audience of each post at any time; delete any post, comment, story or message you created.</li>
          <li>Turn push notifications off in your device settings.</li>
          <li>Block people so they can&apos;t see your profile or contact you.</li>
        </ul>
      </Section>

      <Section id="deletion" title="Deleting your account">
        <p>You can delete your account yourself at any time:</p>
        <ul>
          <li><b>App:</b> Menu → Delete account</li>
          <li><b>Website:</b> Menu → Privacy &amp; account → Delete account</li>
        </ul>
        <p>Deletion is immediate and permanent: your profile, posts, photos and videos, stories, comments, reactions, messages, friendships and notifications are removed from our database, and your uploaded media is deleted from our media storage. Copies may remain in encrypted backups for up to 30 days before they are overwritten. If you can&apos;t sign in, email <a href={`mailto:${email}`}>{email}</a> from the address on your account and we&apos;ll delete it for you.</p>
      </Section>

      <Section title="Children">
        <p>SocialHub is not intended for children under 13 (or the minimum age in your country). We delete accounts we learn belong to them.</p>
      </Section>

      <Section title="Contact">
        <p>Questions or requests: <a href={`mailto:${email}`}>{email}</a>. We&apos;ll post changes to this policy on this page.</p>
      </Section>
    </article>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-3 [&_a]:text-brand [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}
