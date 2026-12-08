import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileBarChart2,
  Layers,
  LayoutTemplate,
  Plug,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { ContactSection } from '@/components/public/ContactSection';
import { CustomizationEnquiryForm } from '@/components/public/CustomizationEnquiryForm';
import { FaqSection, PricingSection } from '@/components/public/PricingSection';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/lib/seo';

export const FEATURES_DATA = [
  {
    id: 'members',
    icon: Users,
    title: 'Every Member, Organized.',
    label: 'Member Management',
    description:
      'Manage your entire member database from one place. Store personal information, contact details, fitness measurements, membership plans and complete member history.',
    highlights: [
      'Member registration',
      'Member profiles',
      'Age and BMI calculation',
      'Membership history',
      'Member ID and QR code',
      'Search and filtering',
    ],
  },
  {
    id: 'attendance',
    icon: ClipboardCheck,
    title: 'Know Who Walks Into Your Gym.',
    label: 'Attendance Management',
    description:
      'Track daily member attendance with quick check-in and check-out functionality. Use QR codes or member identification to record visits.',
    highlights: [
      'QR check-in',
      'Member ID search',
      'Automatic entry time',
      'Exit time tracking',
      'Attendance history',
      'Currently-inside dashboard',
    ],
  },
  {
    id: 'memberships',
    icon: CalendarClock,
    title: 'Never Miss a Membership Renewal.',
    label: 'Membership Management',
    description:
      'Create membership plans, assign them to members and track renewals, expiry dates and membership freezes.',
    highlights: [
      'Monthly and annual plans',
      'Membership renewal',
      'Expiry alerts',
      'Freeze and resume',
      'Membership history',
    ],
  },
  {
    id: 'payments',
    icon: CreditCard,
    title: 'Every Rupee, Accounted For.',
    label: 'Payment Management',
    description:
      'Record member payments, manage pending dues and generate receipts. Understand exactly how much your gym collects.',
    highlights: [
      'Cash, UPI, Cards & Bank transfers',
      'Partial payments',
      'Payment receipts (PDF)',
      'Outstanding dues tracking',
    ],
  },
  {
    id: 'finance',
    icon: TrendingUp,
    title: "Understand Your Gym's Financial Performance.",
    label: 'Revenue and Expenses',
    description:
      'Track your collections and business expenses in one place. Get a clear picture of your financial performance.',
    highlights: [
      'Daily revenue',
      'Monthly revenue',
      'Expense tracking',
      'Pending collections',
      'Financial reports',
    ],
  },
  {
    id: 'staff',
    icon: ShieldCheck,
    title: 'Your Team, Under Control.',
    label: 'Staff Management',
    description:
      'Manage receptionists, trainers and other employees with separate logins and customizable permissions.',
    highlights: [
      'Staff accounts',
      'Trainer management',
      'Role-based access',
      'Permission management',
      'Staff activity tracking',
    ],
  },
  {
    id: 'notifications',
    icon: Bell,
    title: 'Stay Connected With Every Member.',
    label: 'Birthdays and Reminders',
    description:
      'Never forget important member events. Identify birthdays, membership expiry dates and payment dues.',
    highlights: [
      'Birthday reminders',
      'Renewal reminders',
      'Payment reminders',
      'Notification center',
      'WhatsApp message templates',
    ],
  },
  {
    id: 'enquiries',
    icon: UserPlus,
    title: 'Turn Enquiries Into Members.',
    label: 'Enquiry Management',
    description:
      'Track potential customers, follow-ups and membership conversions to grow your gym.',
    highlights: [
      'Walk-in enquiries',
      'Follow-up scheduling',
      'Lead tracking',
      'Conversion status',
      'Enquiry analytics',
    ],
  },
  {
    id: 'reports',
    icon: BarChart3,
    title: 'Make Better Business Decisions.',
    label: 'Reports and Analytics',
    description:
      "Understand your gym's daily performance through meaningful reports and visual analytics.",
    highlights: [
      'Member growth',
      'Revenue analytics',
      'Attendance analytics',
      'Membership reports',
      'Expense reports',
    ],
  },
  {
    id: 'branches',
    icon: Building2,
    title: 'Manage Multiple Gym Locations.',
    label: 'Multi-Branch Management',
    description:
      'Prepare your business to grow with centralized management of multiple branches and their operations.',
    highlights: [
      'Branch management',
      'Branch-specific members',
      'Branch-specific attendance',
      'Branch revenue',
      'Centralized reports',
    ],
  },
];

const CUSTOMIZATION_CARDS = [
  {
    icon: LayoutTemplate,
    title: 'Custom Dashboard',
    points: ['Customized business metrics', 'Personalized analytics', 'Custom reporting'],
  },
  {
    icon: UserCog,
    title: 'Custom Member Management',
    points: ['Additional member fields', 'Custom registration workflows', 'Specialized membership structures'],
  },
  {
    icon: Plug,
    title: 'Advanced Integrations',
    points: [
      'Payment gateway integrations',
      'Biometric attendance integration',
      'WhatsApp automation & external software',
    ],
  },
  {
    icon: Building2,
    title: 'Multi-Branch Customization',
    points: ['Branch-specific dashboards', 'Centralized business reporting', 'Branch-level permissions'],
  },
  {
    icon: FileBarChart2,
    title: 'Custom Reports',
    points: ['Specialized financial reports', 'Business performance analytics', 'Custom export formats'],
  },
  {
    icon: Layers,
    title: 'Additional Features',
    points: ['Custom workflows', 'Special business requirements', 'Tailored gym management features'],
  },
];

export function HomePage() {
  const { user } = useAuth();
  usePageMeta(
    'Manage Your Gym – Complete Gym Management Software',
    'Manage Your Gym – Start Free for 14 Days. Manage memberships, attendance, staff, payments, revenue and expenses in one platform.'
  );

  return (
    <div>
      {/* 2. Hero Section – 14-Day Free Trial */}
      <section className="relative overflow-hidden bg-white pt-12 pb-16 lg:pt-20 lg:pb-20 border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <Badge variant="purple" className="gap-1.5 py-1 px-3 text-[11px]">
              <Sparkles className="h-3.5 w-3.5" /> 14 DAYS FREE TRIAL – NO SUBSCRIPTION FEE DURING TRIAL
            </Badge>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-navy-900 leading-[1.1]">
              Run Your Gym Smarter. Start With 14 Days Free.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Manage your members, attendance, staff, memberships, payments and revenue — all from one powerful gym management platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={user ? '/dashboard' : '/signup?trial=14'}>
                <Button size="lg">
                  {user ? 'Go to Dashboard' : 'Start Your Free 14-Day Trial'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="outline" size="lg">
                  Explore Features
                </Button>
              </a>
            </div>

            <p className="text-xs text-slate-500">
              No commitment during your trial. Explore the platform before choosing a subscription plan.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-xl bg-slate-100 group">
              <img
                src="/images/gym-hero.jpg"
                alt="Modern gym interior managed with Manage Your Gym software"
                className="w-full h-[340px] sm:h-[380px] object-cover group-hover:scale-[1.02] transition-transform duration-500"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Product Dashboard Preview */}
      <section className="py-14 bg-slate-50 border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">
              Your Complete Gym Admin Dashboard
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              A clean, fast workspace built for gym owners, receptionists, trainers, and accountants.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-navy-900 px-4 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-[11px] font-medium text-slate-300">
                    Manage Your Gym — Admin Dashboard Layout Preview
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">Multi-Tenant SaaS</span>
              </div>
              <div className="p-5 grid grid-cols-1 md:grid-cols-4 gap-4 bg-white">
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500">Active Members</p>
                  <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">342</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500">Monthly Collections</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">₹2,48,500</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500">Currently Inside</p>
                  <p className="text-2xl font-bold text-brand-600 tabular-nums mt-1">28</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500">Expiring (7d)</p>
                  <p className="text-2xl font-bold text-amber-600 tabular-nums mt-1">11</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Key Benefits */}
      <section className="py-10 bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            'Easy Member Management',
            'Smart Attendance Tracking',
            'Complete Payment Management',
            'Real-Time Business Analytics',
          ].map((benefit) => (
            <div
              key={benefit}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm font-semibold text-slate-800"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>{benefit}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Features Overview */}
      <section id="features" className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Everything Your Gym Needs. All in One Place.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Spend less time managing operations and more time helping members achieve their fitness goals.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES_DATA.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.id}
                  id={feat.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-brand-300 hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                      {feat.label}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{feat.description}</p>
                  <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                    {feat.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-600 shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. How It Works */}
      <section className="py-16 bg-navy-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold tracking-tight">How It Works</h2>
            <p className="mt-2 text-sm text-slate-300">
              Start your 14-day free trial and organize your entire gym in minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Create Your Gym Account',
                desc: 'Register your gym and enter your business information.',
              },
              {
                step: '02',
                title: 'Set Up Your Gym',
                desc: 'Create membership plans, add members and configure your staff.',
              },
              {
                step: '03',
                title: 'Manage Everything',
                desc: 'Track attendance, collect payments, monitor revenue and manage daily operations.',
              },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-slate-800 bg-navy-800/70 p-6">
                <span className="text-xs font-bold text-brand-400 tracking-wider">
                  STEP {s.step}
                </span>
                <h3 className="text-lg font-bold text-white mt-2">{s.title}</h3>
                <p className="text-sm text-slate-300 mt-2">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Gym Management Visual Showcase */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Built for Real Gym Operations
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              From front-desk QR check-ins to personal training progress tracking.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                src: '/images/gym-reception.jpg',
                alt: 'Gym reception desk with QR check-in',
                title: 'Front-Desk Check-In & Payments',
                desc: 'Fast QR scanning, member lookup, and instant PDF receipts.',
              },
              {
                src: '/images/gym-hero.jpg',
                alt: 'Modern fitness studio floor and strength equipment',
                title: 'Trainer & Workout Management',
                desc: 'Assign trainers, build workout plans, and track BMI progress.',
              },
              {
                src: '/images/gym-reception.jpg',
                alt: 'Multi-branch reception and member management',
                title: 'Multi-Branch & Studio Ready',
                desc: 'Scale from a single gym floor to multiple branches seamlessly.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm group"
              >
                <div className="overflow-hidden h-52 bg-slate-100">
                  <img
                    src={card.src}
                    alt={card.alt}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Pricing Plans */}
      <PricingSection showFaq={false} />

      {/* 9. Customization Services */}
      <section id="customization" className="py-16 lg:py-20 bg-white border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <Badge variant="info" className="mb-3">
              Tailored Solutions
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Need Something Special for Your Gym?
            </h2>
            <p className="mt-3 text-base font-medium text-slate-700">
              Every gym operates differently. We can customize Manage Your Gym to match your business workflow and requirements.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Looking for a special feature, customized dashboard, additional reports, custom member management workflows or integrations? Tell us what you need. We will discuss the best solution for your gym.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CUSTOMIZATION_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 hover:border-brand-300 transition-colors"
                >
                  <div className="h-10 w-10 rounded-xl bg-navy-900 text-white flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                  <ul className="mt-3 space-y-1.5">
                    {card.points.map((pt) => (
                      <li key={pt} className="text-xs text-slate-600 flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-600 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center space-y-3">
            <a href="#enquiry">
              <Button size="lg">
                Discuss Your Requirements <ArrowRight className="h-4 w-4" />
              </Button>
            </a>
            <p className="text-xs text-slate-500">
              Customization scope, timeline, and pricing are discussed separately based on your specific requirements.
            </p>
          </div>
        </div>
      </section>

      {/* 10. Customization Enquiry Form */}
      <section id="enquiry" className="py-16 bg-slate-50 border-t border-slate-200/70">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <CustomizationEnquiryForm source="homepage" />
        </div>
      </section>

      {/* 11. Frequently Asked Questions */}
      <FaqSection />

      {/* 12. Contact Section */}
      <ContactSection />
    </div>
  );
}
