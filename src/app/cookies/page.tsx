import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

export const metadata = {
  title: "Cookie Policy | Invoice Recovery Assistant",
  description:
    "Details of the cookies and browser storage used by Invoice Recovery Assistant.",
};

export default function CookiesPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-slate-700 leading-relaxed">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Legal &amp; Privacy
          </p>
          <h1 className="text-3xl font-bold text-slate-900">Cookie Policy</h1>
          <p className="text-xs text-slate-500">
            Effective date: <span className="font-mono">[EFFECTIVE DATE]</span>{" "}
            &middot; Last updated:{" "}
            <span className="font-mono">[LAST UPDATED DATE]</span>
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Legal Review Notice:</strong> Review with qualified legal
            counsel if you add analytics, marketing pixels, consent banners, or
            third-party widgets in the future.
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            1. What Cookies Are
          </h2>
          <p>
            Cookies are small text files stored by your browser when you visit a
            website. They help web applications keep you signed in and maintain
            security across page requests.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Cookies Currently Used by the Service
          </h2>
          <p>
            Based on a review of the application codebase, Invoice Recovery
            Assistant uses <strong>one strictly necessary session cookie</strong>{" "}
            and does not load third-party advertising or behavioral analytics
            trackers by default.
          </p>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cookie Name</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Attributes &amp; Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-mono text-slate-900">
                    ira_session
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Authenticates your signed-in session and selected
                    organization workspace.
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    Strictly necessary
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    HttpOnly, SameSite=Lax, Secure in production, up to 7 days
                    (cleared on sign-out).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Third-Party Scripts &amp; Future Integrations
          </h2>
          <p>
            The application contains gated code for an optional future Meta
            WhatsApp Business Platform Embedded Signup integration. While that
            feature is disabled (&ldquo;Coming Soon&rdquo;), the Facebook SDK
            script is <strong>not</strong> loaded. If enabled in the future,
            connecting a WhatsApp Business account may involve Meta cookies
            governed by Meta&apos;s policies.
          </p>
          <p>
            When completing paid checkout, you are redirected to our external
            payment provider (such as Stripe), which may set its own strictly
            necessary payment and fraud-prevention cookies on its hosted domain.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            4. Managing Cookies
          </h2>
          <p>
            You can clear or block cookies through your browser settings. Please
            note that blocking the strictly necessary{" "}
            <code className="font-mono">ira_session</code> cookie will prevent
            you from signing in to your workspace.
          </p>
          <p>
            For more information about how personal data is handled, see our{" "}
            <Link href="/privacy" className="text-emerald-700 hover:underline">
              Privacy Policy
            </Link>{" "}
            or contact{" "}
            <span className="font-mono">[PRIVACY CONTACT EMAIL]</span>.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
