/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Data Deletion · Nippon CRM",
  description: "How to request deletion of your personal data from Nippon Toyota's CRM.",
};

export default function DataDeletionPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12">
      <div className="mx-auto max-w-3xl px-6">
        <div className="mb-8 flex items-center gap-3">
          <div className="rounded-lg bg-brand-600 px-2.5 py-2"><Logo className="h-8 text-white" /></div>
          <span className="text-lg font-semibold text-slate-900">Nippon Toyota · CRM</span>
        </div>

        <h1 className="text-3xl font-semibold text-slate-900">Data Deletion Instructions</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: 30 December 2026</p>

        <div className="prose prose-slate mt-8 max-w-none text-slate-700">
          <p>
            Nippon Toyota respects your right to control your personal data. If you submitted an
            enquiry through our website, a walk-in, a phone call, or a Meta / Facebook /
            Instagram Lead Ad, that enquiry is stored in our internal CRM. You can ask us to
            delete the personal data we hold about you at any time by following the steps below.
          </p>

          <h2>How to request deletion</h2>
          <ol>
            <li>
              Send an email to{" "}
              <a href="mailto:customercare@nippontoyota.in?subject=Data%20Deletion%20Request" className="text-brand-600 hover:underline">
                customercare@nippontoyota.in
              </a>{" "}
              with the subject line <strong>"Data Deletion Request"</strong>.
            </li>
            <li>
              Include in the email:
              <ul>
                <li>Your full name.</li>
                <li>The mobile number you used when you contacted us.</li>
                <li>(Optional) the email address or Facebook / Instagram handle you submitted the
                  enquiry from, so we can locate the record faster.</li>
                <li>A short confirmation such as: <em>"I request deletion of my personal data from
                  the Nippon Toyota CRM."</em></li>
              </ul>
            </li>
            <li>
              You may also call us on <strong>+91 484 000 0000</strong> during working hours
              (Mon–Sat, 9:00 AM – 6:30 PM IST).
            </li>
          </ol>

          <h2>What happens next</h2>
          <ul>
            <li>We will confirm receipt of your request within <strong>2 working days</strong>.</li>
            <li>We will verify your identity using the mobile number / email tied to the enquiry.</li>
            <li>Your personal data will be deleted or anonymised in our CRM within
              <strong> 30 days</strong> of a verified request.</li>
          </ul>

          <h2>What we may need to keep</h2>
          <p>
            Where you have already purchased a vehicle from us, or where data is required to meet
            statutory, warranty, tax or regulatory obligations, we may retain limited information
            for the period prescribed by law. In such cases, we will tell you which data we had to
            retain and why.
          </p>

          <h2>Deleting data shared via Facebook / Instagram Lead Ads</h2>
          <p>
            If you submitted an enquiry through a Facebook or Instagram Lead Ad, the same email
            or phone-based request above will remove it from our CRM. If you also want to remove
            the submission from your Meta account, you can do so in your Facebook settings:
            <br />
            <a
              href="https://www.facebook.com/settings?tab=your_facebook_information"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 hover:underline"
            >
              Facebook · Your Information
            </a>.
          </p>

          <h2>Contact</h2>
          <p>
            <strong>Nippon Toyota — Customer Care</strong><br />
            Email: <a href="mailto:customercare@nippontoyota.in" className="text-brand-600 hover:underline">customercare@nippontoyota.in</a><br />
            Phone: +91 484 000 0000
          </p>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
          <Link href="/login" className="text-brand-600 hover:underline">Back to sign in</Link>
          <span className="px-2">·</span>
          <Link href="/privacy-policy" className="text-brand-600 hover:underline">Privacy Policy</Link>
        </div>
      </div>
    </div>
  );
}
