import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api, getErrorMessage } from '@/lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setPreviewToken(res.data.data?.resetTokenPreview || null);
      toast({ type: 'success', title: 'Reset request processed' });
    } catch (err) {
      toast({ type: 'error', title: 'Request failed', description: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-lg font-bold text-slate-900 mb-1">Forgot Password</h1>
        <p className="text-xs text-slate-500 mb-5">
          Enter your registered email to generate a password reset token.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" loading={loading}>
            Request Password Reset
          </Button>
        </form>

        {previewToken && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Development Reset Token:</p>
            <code className="block break-all mt-1">{previewToken}</code>
            <Link
              to={`/reset-password?token=${encodeURIComponent(previewToken)}`}
              className="mt-2 inline-block font-semibold text-brand-600 hover:underline"
            >
              Proceed to Reset Password →
            </Link>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/login" className="text-brand-600 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
