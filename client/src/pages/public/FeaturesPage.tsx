import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/lib/seo';
import { FEATURES_DATA } from './HomePage';

export function FeaturesPage() {
  const { user } = useAuth();
  usePageMeta(
    'Features – Manage Your Gym',
    'Explore member management, QR attendance tracking, payment collection, staff permissions, and analytics in Manage Your Gym.'
  );

  return (
    <div className="py-14 lg:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-14">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Everything Your Gym Needs. All in One Place.
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Every module in Manage Your Gym is built for real daily gym operations—with strict multi-tenant data isolation and role-based access control.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FEATURES_DATA.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.id}
                id={feat.id}
                className="rounded-2xl border border-slate-200 p-6 bg-slate-50/40"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-600 text-white flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                      {feat.label}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900">{feat.title}</h2>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {feat.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-14 rounded-2xl bg-navy-900 text-white p-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">Ready to streamline your gym?</h3>
            <p className="text-sm text-slate-300 mt-1">
              Create your gym workspace and choose a monthly, 6-month, or annual plan.
            </p>
          </div>
          <Link to={user ? '/dashboard' : '/signup'}>
            <Button size="lg">
              {user ? 'Go to Dashboard' : 'Start Managing Your Gym'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
