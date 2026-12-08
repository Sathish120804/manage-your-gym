import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronDown, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/DataTable';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

export interface SaaSPlan {
  _id: string;
  name: string;
  slug: 'monthly' | 'six_months' | 'yearly';
  price: number;
  durationInMonths: number;
  equivalentMonthlyPrice: number;
  billingLabel: string;
  badge?: string;
  description: string;
  features: string[];
}

const FAQS = [
  {
    q: 'What is Manage Your Gym?',
    a: 'Manage Your Gym is an all-in-one, multi-tenant Gym Management CRM SaaS platform designed to handle members, attendance, plans, payments, expenses, enquiries, staff roles, and analytics.',
  },
  {
    q: 'Who can use this platform?',
    a: 'Independent gym owners, fitness studios, small and medium-sized gyms, personal training studios, and multi-branch gym chains.',
  },
  {
    q: 'Can I manage all my gym members?',
    a: 'Yes. You can register members, auto-calculate age and BMI, generate unique Member IDs and QR codes, track body progress, and maintain full membership and payment history.',
  },
  {
    q: 'Can I track daily attendance?',
    a: 'Yes. Receptionists and staff can check members in and out via QR code scanning, Member ID, name, or mobile search, and monitor who is currently inside the gym.',
  },
  {
    q: 'Can I manage cash and UPI payments?',
    a: 'Yes. You can record Cash, UPI, Debit/Credit Card, and Bank Transfer payments—including partial payments and outstanding dues—without needing an online payment gateway.',
  },
  {
    q: 'Can I download payment receipts?',
    a: 'Yes. Every recorded member payment generates a printable and downloadable PDF receipt with your gym branding and remaining balance.',
  },
  {
    q: 'Can I manage multiple staff accounts?',
    a: 'Yes. Gym owners can create separate accounts for managers, receptionists, trainers, and accountants with granular role-based permissions.',
  },
  {
    q: 'Can I renew my subscription?',
    a: 'Yes. You can renew or switch to a 6-month or annual subscription anytime from your Gym Dashboard Subscription & Billing page.',
  },
  {
    q: 'What happens when my subscription expires?',
    a: 'Your gym member and financial records are never deleted. Normal operations are paused until renewal, while you retain access to billing, renewal, and data export.',
  },
  {
    q: 'Can I access the dashboard from mobile?',
    a: 'Yes. Both the public website and the admin dashboard are fully responsive across desktop, tablet, and mobile browsers.',
  },
];

export function FaqSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  return (
    <section id="faq" className="py-16 bg-slate-50 border-t border-slate-200/70">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-8">
          Frequently Asked Questions
        </h3>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <span className="text-sm font-semibold text-slate-900">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PricingSection({ showFaq = true }: { showFaq?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['public-subscription-plans'],
    queryFn: async () => (await api.get('/subscriptions/plans')).data.data,
  });

  const plans: SaaSPlan[] = data?.plans || [];

  const handleSelectPlan = (plan: SaaSPlan) => {
    if (user) {
      navigate(`/dashboard/subscription?plan=${plan.slug}`);
    } else {
      navigate(`/signup?plan=${plan.slug}`);
    }
  };

  const ctaText = (slug: string) => {
    if (slug === 'monthly') return 'Subscribe Monthly';
    if (slug === 'six_months') return 'Subscribe for 6 Months';
    return 'Subscribe Annually';
  };

  return (
    <section id="pricing" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge variant="purple" className="mb-3">
            Simple & Transparent
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Simple Pricing. Powerful Gym Management.
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Choose the subscription that works for your gym. Get access to the complete gym management platform through one straightforward plan.
          </p>
        </div>

        {/* Prominent 14-day Free Trial Callout */}
        <div className="mb-10 rounded-2xl border border-brand-200 bg-brand-50/70 px-6 py-4 flex flex-wrap items-center justify-between gap-4 max-w-4xl mx-auto">
          <p className="text-sm font-semibold text-navy-900">
            Not ready to subscribe? Try Manage Your Gym free for 14 days.
          </p>
          <Link to={user ? '/dashboard' : '/signup?trial=14'}>
            <Button size="sm">
              {user ? 'Go to Dashboard' : 'Start Free Trial'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {plans.map((plan) => {
              const isPopular = plan.slug === 'six_months';
              const isBestValue = plan.slug === 'yearly';
              return (
                <div
                  key={plan._id}
                  className={`rounded-2xl border bg-white p-7 flex flex-col justify-between transition-shadow ${
                    isPopular
                      ? 'border-brand-600 shadow-lg ring-1 ring-brand-600/20'
                      : 'border-slate-200 shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                      {isPopular && (
                        <Badge variant="purple" className="gap-1">
                          <Sparkles className="h-3 w-3" /> Popular
                        </Badge>
                      )}
                      {isBestValue && <Badge variant="success">Best Value</Badge>}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                        {formatCurrency(plan.price, 'INR', '₹')}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        / {plan.durationInMonths === 1 ? 'month' : `${plan.durationInMonths} months`}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-brand-600 mt-1.5">
                      {plan.durationInMonths === 1
                        ? '₹1,000/month • Billed monthly'
                        : `Approx. ₹${plan.equivalentMonthlyPrice}/month • Billed upfront`}
                    </p>
                    <p className="text-xs text-slate-500 mt-3">{plan.description}</p>

                    <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-5">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                          <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Button
                      variant={isPopular ? 'primary' : 'secondary'}
                      size="lg"
                      className="w-full"
                      onClick={() => handleSelectPlan(plan)}
                    >
                      {ctaText(plan.slug)}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white px-6 py-5 flex flex-wrap items-center justify-between gap-4 max-w-4xl mx-auto">
          <p className="text-sm font-medium text-slate-700">
            Every plan includes all core gym management features. Need something customized for your gym? Talk to our team.
          </p>
          <a href="/#enquiry">
            <Button variant="outline" size="sm">
              Request Customization
            </Button>
          </a>
        </div>

        {showFaq && (
          <div className="mt-16">
            <FaqSection />
          </div>
        )}
      </div>
    </section>
  );
}
