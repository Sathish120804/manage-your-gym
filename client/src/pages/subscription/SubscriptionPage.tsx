import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CheckCircle2, CreditCard, ShieldAlert, Sparkles } from 'lucide-react';
import { SaaSPlan } from '@/components/public/PricingSection';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function SubscriptionPage() {
  const [searchParams] = useSearchParams();
  const preferredPlanSlug = searchParams.get('plan');
  const { gym, user, refreshAuth } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [mockOrder, setMockOrder] = useState<{
    subscriptionId: string;
    orderId: string;
    plan: SaaSPlan;
    message: string;
  } | null>(null);

  const { data: plansData, isLoading: loadingPlans } = useQuery({
    queryKey: ['public-subscription-plans'],
    queryFn: async () => (await api.get('/subscriptions/plans')).data.data,
  });

  const { data: currentData, isLoading: loadingCurrent } = useQuery({
    queryKey: ['subscription-current'],
    queryFn: async () => (await api.get('/subscriptions/current')).data.data,
  });

  const verifyMutation = useMutation({
    mutationFn: async (payload: {
      subscriptionId: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
      mockConfirm?: boolean;
    }) => api.post('/subscriptions/verify', payload),
    onSuccess: async () => {
      toast({
        type: 'success',
        title: 'Subscription Activated!',
        description: 'Your gym dashboard is now fully unlocked.',
      });
      setMockOrder(null);
      await refreshAuth();
      qc.invalidateQueries({ queryKey: ['subscription-current'] });
      navigate('/dashboard');
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Verification failed', description: getErrorMessage(err) });
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: async (planId: string) =>
      (await api.post('/subscriptions/create-order', { planId })).data.data,
    onSuccess: async (orderData) => {
      if (orderData.mode === 'mock_dev') {
        setMockOrder({
          subscriptionId: orderData.subscriptionId,
          orderId: orderData.orderId,
          plan: orderData.plan,
          message: orderData.message,
        });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast({
          type: 'error',
          title: 'Checkout script failed',
          description: 'Could not load Razorpay Checkout.',
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: 'Manage Your Gym',
        description: `${orderData.plan.name} SaaS Subscription`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: gym?.phone,
        },
        handler: (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          verifyMutation.mutate({
            subscriptionId: orderData.subscriptionId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
        },
      });
      rzp.open();
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Order creation failed', description: getErrorMessage(err) });
    },
  });

  if (loadingPlans || loadingCurrent) {
    return <Skeleton className="h-96" />;
  }

  const plans: SaaSPlan[] = plansData?.plans || [];
  const activeSub = currentData?.activeSubscription;
  const hasActive = currentData?.hasActiveSubscription;
  const isPaidActive = currentData?.isPaidActive;
  const isTrial = currentData?.isTrial;
  const history = currentData?.history || [];

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="Gym SaaS Subscription & Billing"
        subtitle="Manage your Manage Your Gym platform subscription (separate from gym member collections)"
      />

      {/* Current Status Banner */}
      {isPaidActive && activeSub ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                Active Plan: {activeSub.planSnapshot.name}
              </h3>
              <p className="text-xs text-emerald-800 mt-0.5">
                Valid from {formatDate(activeSub.startDate)} until {formatDate(activeSub.endDate)} (
                <strong>{currentData.daysRemaining} days remaining</strong>)
              </p>
            </div>
          </div>
          {currentData.expiringSoon && (
            <Badge variant="warning">Expiring Soon — Renew Below</Badge>
          )}
        </div>
      ) : isTrial ? (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-brand-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Your free trial is active. You have {currentData.daysRemaining} days remaining.
              </h3>
              <p className="text-xs text-slate-700 mt-1">
                Trial Start: <strong>{formatDate(currentData.trialStartDate)}</strong> • Trial Expiry:{' '}
                <strong>{formatDate(currentData.trialEndDate)}</strong> • Remaining:{' '}
                <strong>{currentData.daysRemaining} days</strong>
              </p>
            </div>
          </div>
          <Badge variant="purple">14-Day Free Trial</Badge>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-700 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-amber-950">
              Your free trial or subscription has ended. Choose a subscription plan to continue managing your gym.
            </h3>
            <p className="text-xs text-amber-900 mt-0.5">
              Select Monthly, Six Months, or Yearly below to restore full access. Your gym data and exports remain preserved.
            </p>
          </div>
        </div>
      )}

      {!currentData?.razorpayConfigured && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Razorpay Credentials Not Configured:</strong>{' '}
            {currentData?.mockModeAvailable
              ? 'Local development mock payment mode is available for testing subscription activation.'
              : 'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server to process live payments.'}
          </span>
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isSelected = preferredPlanSlug === plan.slug;
          const isPopular = plan.slug === 'six_months';
          return (
            <Card
              key={plan._id}
              className={`flex flex-col justify-between ${
                isSelected || isPopular ? 'border-brand-600 ring-1 ring-brand-600/20' : ''
              }`}
            >
              <CardHeader
                title={plan.name}
                subtitle={plan.billingLabel}
                action={
                  isPopular ? (
                    <Badge variant="purple" className="gap-1">
                      <Sparkles className="h-3 w-3" /> Popular
                    </Badge>
                  ) : plan.slug === 'yearly' ? (
                    <Badge variant="success">Best Value</Badge>
                  ) : null
                }
              />
              <CardBody className="flex-1 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                      {formatCurrency(plan.price, 'INR', '₹')}
                    </span>
                    <span className="text-xs text-slate-500">
                      / {plan.durationInMonths} mo
                    </span>
                  </div>
                  <p className="text-xs font-medium text-brand-600 mt-1">
                    Approx. ₹{plan.equivalentMonthlyPrice}/month
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {plan.features.slice(0, 6).map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  className="w-full"
                  variant={isPopular || isSelected ? 'primary' : 'secondary'}
                  loading={createOrderMutation.isPending}
                  onClick={() => createOrderMutation.mutate(plan._id)}
                >
                  <CreditCard className="h-4 w-4" />
                  {isPaidActive ? `Renew / Extend (${plan.name})` : `Subscribe ${plan.name}`}
                </Button>
              </CardBody>
            </Card>
          );
        })}
      </div>

      {/* SaaS Subscription History */}
      <Card>
        <CardHeader title="SaaS Subscription Billing History" subtitle="Platform subscription transactions for your gym only" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Mode / Txn</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                    No subscription orders yet.
                  </td>
                </tr>
              ) : (
                history.map((h: Record<string, unknown>) => {
                  const snap = h.planSnapshot as { name?: string };
                  return (
                    <tr key={String(h._id)}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{snap?.name}</td>
                      <td className="py-3 px-4 font-bold tabular-nums">
                        {formatCurrency(Number(h.totalAmount), 'INR', '₹')}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {h.startDate ? `${formatDate(String(h.startDate))} → ${formatDate(String(h.endDate))}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="uppercase font-medium">{String(h.paymentMode)}</span>
                        {h.transactionId ? <p className="text-slate-400">{String(h.transactionId)}</p> : null}
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={String(h.status)} /></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Explicit Dev Mock Payment Modal */}
      <Dialog
        open={Boolean(mockOrder)}
        onClose={() => setMockOrder(null)}
        title="Development Mock Payment Checkout"
        maxWidth="max-w-md"
      >
        {mockOrder && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="font-bold">Test Mode Only (Not a Real Transaction)</p>
              <p className="mt-1">{mockOrder.message}</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
              <p><strong>Plan:</strong> {mockOrder.plan.name}</p>
              <p><strong>Amount:</strong> {formatCurrency(mockOrder.plan.price, 'INR', '₹')}</p>
              <p><strong>Mock Order ID:</strong> {mockOrder.orderId}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setMockOrder(null)}>
                Cancel
              </Button>
              <Button
                loading={verifyMutation.isPending}
                onClick={() =>
                  verifyMutation.mutate({
                    subscriptionId: mockOrder.subscriptionId,
                    mockConfirm: true,
                  })
                }
              >
                Confirm Test Activation
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
