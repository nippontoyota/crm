/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Privacy Policy · Nippon CRM",
  description: "How Nippon Toyota's CRM collects, uses, stores and protects customer and lead data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-12">
      <div className="mx-auto max-w-3xl px-6">
        <div className="mb-8 flex items-center gap-3">
          <div className="rounded-lg bg-brand-600 px-2.5 py-2"><Logo className="h-8 text-white" /></div>
          <span className="text-lg font-semibold text-slate-900">Nippon Toyota · CRM</span>
        </div>

        <h1 className="text-3xl font-semibold text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: 30 December 2026</p>

        <div className="prose prose-slate mt-8 max-w-none text-slate-700">
          <p>
            Nippon Toyota ("we", "us", "our") operates an internal Customer Relationship Management
            (CRM) system used by our sales and customer-assistance teams to handle vehicle enquiries,
            test drives, bookings and after-sale follow-ups. This Privacy Policy explains what
            personal data we collect, why we collect it, how we store it and what rights you have
            over it.
          </p>

          <h2>1. Information we collect</h2>
          <p>We collect the following information about prospective and existing customers:</p>
          <ul>
            <li>Name, mobile number and (where provided) email address.</li>
            <li>Address, city, district, state and PIN code.</li>
            <li>Interested car model, variant and colour; trade-in details.</li>
            <li>Source of the enquiry (walk-in, tele-call, Meta / Facebook / Instagram lead
              ad, web form, co-dealer referral, etc.).</li>
            <li>PAN card number and other KYC details when a booking is created, as required by
              applicable law.</li>
            <li>Call, visit and follow-up history logged by our Customer Assistance Co-ordinators
              and Sales Officers.</li>
          </ul>

          <h2>2. How we collect it</h2>
          <ul>
            <li>Directly from you when you call, walk in, submit an enquiry on our website, or
              reach out through social media (Meta Lead Ads on Facebook / Instagram).</li>
            <li>From lead-generation partners (such as Meta, Google and third-party aggregators)
              who share enquiries you have voluntarily submitted through their platforms.</li>
            <li>From our dealership systems when you book, take delivery or service a vehicle
              with us.</li>
          </ul>

          <h2>3. Why we use your data</h2>
          <ul>
            <li>To respond to your enquiry about our vehicles and services.</li>
            <li>To schedule test drives and follow-up calls.</li>
            <li>To process bookings, retail deliveries and after-sale communication.</li>
            <li>To improve our internal processes, training and reporting. Aggregated,
              non-identifying data may be used for dashboards and analytics.</li>
          </ul>

          <h2>4. Sharing your data</h2>
          <p>
            We do not sell your personal data. We share it only with:
          </p>
          <ul>
            <li>Toyota Kirloskar Motor and its authorised systems (for example DMS / iCrop /
              Lead Management) where required for vehicle sale and after-sales support.</li>
            <li>Service providers who help us run the CRM (for example our cloud hosting and
              database provider), under contractual confidentiality obligations.</li>
            <li>Regulators or law-enforcement authorities when legally required.</li>
          </ul>

          <h2>5. Data storage and security</h2>
          <p>
            Data is stored in encrypted form in a managed PostgreSQL database hosted in India
            (Mumbai region). Passwords are hashed using bcrypt. Access is restricted to
            authenticated employees of Nippon Toyota through role-based permissions
            (Administrator, Sales Manager, Team Leader, Customer Assistance Co-ordinator,
            Sales Officer).
          </p>

          <h2>6. How long we keep your data</h2>
          <p>
            We retain enquiry and customer data for as long as required to serve you and to
            meet statutory record-keeping obligations. You can request deletion earlier — see
            the next section.
          </p>

          <h2>7. Your rights</h2>
          <ul>
            <li>You can ask us to show the personal data we hold about you.</li>
            <li>You can ask us to correct any inaccurate data.</li>
            <li>You can ask us to delete your data — see our
              {" "}<Link href="/data-deletion" className="text-brand-600 hover:underline">Data Deletion</Link>{" "}
              page for instructions.</li>
            <li>You can withdraw consent for marketing or follow-up communication at any time.</li>
          </ul>

          <h2>8. Cookies</h2>
          <p>
            The CRM is an internal application used by our staff and uses only essential
            session cookies required to keep users signed in. It does not place advertising
            or analytics cookies on customer devices.
          </p>

          <h2>9. Contact us</h2>
          <p>
            For any question about this policy or your personal data, please contact:<br />
            <strong>Nippon Toyota — Customer Care</strong><br />
            Email: <a href="mailto:customercare@nippontoyota.in" className="text-brand-600 hover:underline">customercare@nippontoyota.in</a><br />
            Phone: +91 484 000 0000
          </p>

          <h2>10. Changes to this policy</h2>
          <p>
            We may update this Privacy Policy from time to time. The "Last updated" date at the
            top of the page will reflect the latest revision.
          </p>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
          <Link href="/login" className="text-brand-600 hover:underline">Back to sign in</Link>
          <span className="px-2">·</span>
          <Link href="/data-deletion" className="text-brand-600 hover:underline">Data Deletion</Link>
        </div>
      </div>
    </div>
  );
}
