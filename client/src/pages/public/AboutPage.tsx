import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Dumbbell, Lock, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/lib/seo';

export function AboutPage() {
  const { user } = useAuth();
  usePageMeta(
    'About – Manage Your Gym',
    'Learn how Manage Your Gym helps independent gyms, fitness studios, and gym chains run smarter.'
  );

  return (
    <div className="py-14 lg:py-20 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Run Your Gym. Manage Everything. Grow Smarter.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Manage Your Gym was built to replace fragmented spreadsheets, paper attendance registers, and disconnected billing tools with one unified, multi-tenant SaaS platform tailored for fitness businesses.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <img
              src="/images/gym-hero.jpg"
              alt="Modern gym interior equipped for strength and fitness training"
              loading="lazy"
              className="w-full h-56 object-cover"
            />
          </div>
          <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <img
              src="/images/gym-reception.jpg"
              alt="Modern gym reception desk and member check-in"
              loading="lazy"
              className="w-full h-56 object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Dumbbell,
              title: 'Built for Every Fitness Business',
              desc: 'Designed for independent gym owners, fitness studios, personal training centers, small and medium-sized gyms, and multi-branch gym chains.',
            },
            {
              icon: Lock,
              title: 'Strict Multi-Tenant Isolation',
              desc: 'Every gym operates in an isolated tenant workspace. Your members, payments, staff, and reports are strictly scoped to your gym.',
            },
            {
              icon: Users,
              title: 'Role-Based Team Control',
              desc: 'Give receptionists check-in and collection tools, trainers workout and body progress tools, and accountants full ledger visibility—without exposing sensitive data.',
            },
            {
              icon: Building2,
              title: 'Ready for Multi-Branch Growth',
              desc: 'Start with a single gym location and expand into multiple branches with centralized reporting and subscription continuity.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 p-6 bg-slate-50/50">
                <Icon className="h-6 w-6 text-brand-600 mb-3" />
                <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="flex gap-3">
          <Link to={user ? '/dashboard' : '/signup'}>
            <Button size="lg">{user ? 'Go to Dashboard' : 'Get Started Today'}</Button>
          </Link>
          <Link to="/pricing">
            <Button variant="outline" size="lg">View Pricing</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
