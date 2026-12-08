import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { usePageMeta } from '@/lib/seo';

export function RegisterGymPage() {
  usePageMeta('Sign Up – Manage Your Gym', 'Register your gym workspace on Manage Your Gym.');
  const [searchParams] = useSearchParams();
  const preferredPlan = searchParams.get('plan') || '';
  const isTrialIntent = searchParams.get('trial') === '14' || !preferredPlan;

  const [form, setForm] = useState({
    gymName: '',
    ownerName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: 'India',
    password: '',
    confirmPassword: '',
    currency: 'INR',
    currencySymbol: '₹',
    timezone: 'Asia/Kolkata',
  });
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast({
        type: 'error',
        title: 'Password mismatch',
        description: 'Password and Confirm Password must match.',
      });
      return;
    }
    setLoading(true);
    try {
      const { confirmPassword: _cp, ...payload } = form;
      const res = await api.post('/auth/register', payload);
      setSession(res.data.data.user, res.data.data.gym, res.data.data.subscription);
      toast({
        type: 'success',
        title: '14-Day Free Trial Activated!',
        description: 'Welcome to Manage Your Gym. Explore your full dashboard free for 14 days.',
      });
      if (preferredPlan && !isTrialIntent) {
        navigate(`/dashboard/subscription?plan=${encodeURIComponent(preferredPlan)}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      toast({ type: 'error', title: 'Registration failed', description: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-navy-900 text-white flex items-center justify-center">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Start Your 14-Day Free Trial</h1>
              <p className="text-xs text-slate-500">
                No subscription fee during trial • Multi-tenant isolated Gym CRM
              </p>
            </div>
          </Link>
          <Link to="/" className="text-xs font-medium text-slate-500 hover:text-slate-900">
            ← Back to Home
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Gym Owner Name"
              required
              placeholder="e.g., Vikram Rao"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
            />
            <Input
              label="Gym Name"
              required
              placeholder="e.g., IronForge Fitness"
              value={form.gymName}
              onChange={(e) => setForm({ ...form, gymName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email Address"
              type="email"
              required
              placeholder="owner@yourgym.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Mobile Number"
              required
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <Input
            label="Gym Address"
            placeholder="Street address, area"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="City"
              placeholder="Bengaluru"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <Input
              label="Country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => {
                const c = e.target.value;
                const symbols: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
                setForm({ ...form, currency: c, currencySymbol: symbols[c] || '₹' });
              }}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Password"
              type="password"
              required
              hint="Minimum 8 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input
              label="Confirm Password"
              type="password"
              required
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            />
          </div>

          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Start Free 14-Day Trial
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
