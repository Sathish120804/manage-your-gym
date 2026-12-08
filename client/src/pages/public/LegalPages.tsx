import React from 'react';
import { usePageMeta } from '@/lib/seo';

export function PrivacyPage() {
  usePageMeta('Privacy Policy – Manage Your Gym');
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-4 text-sm text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
      <p>
        Manage Your Gym operates as a multi-tenant SaaS platform. Each gym tenant&apos;s member, attendance, payment, and staff records are logically isolated and scoped to that gym&apos;s authenticated context.
      </p>
      <p>
        Passwords are hashed using bcrypt, sessions are secured with HTTP-only cookies, and payment gateway secrets remain strictly server-side.
      </p>
    </div>
  );
}

export function TermsPage() {
  usePageMeta('Terms and Conditions – Manage Your Gym');
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-4 text-sm text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">Terms and Conditions</h1>
      <p>
        Access to the Manage Your Gym Admin Dashboard is governed by an active subscription plan (Monthly, Six Months, or Yearly). Gym owners are responsible for the accuracy of member and financial records entered by their staff.
      </p>
      <p>
        If a subscription expires, normal operational modules are restricted until renewal, while data export and billing access remain preserved.
      </p>
    </div>
  );
}

export function RefundPolicyPage() {
  usePageMeta('Refund Policy – Manage Your Gym');
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-4 text-sm text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">Refund Policy</h1>
      <p>
        SaaS subscription plans (Monthly, Six Months, and Yearly) are billed upfront for the selected duration. Please contact support@manageyourgym.example for billing assistance or duplicate charge resolution.
      </p>
    </div>
  );
}
