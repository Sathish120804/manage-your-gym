import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api, getErrorMessage } from '@/lib/api';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast({ type: 'success', title: 'Password updated', description: 'You can now sign in.' });
      navigate('/login');
    } catch (err) {
      toast({ type: 'error', title: 'Reset failed', description: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-lg font-bold text-slate-900 mb-1">Reset Password</h1>
        <p className="text-xs text-slate-500 mb-5">Enter your reset token and new password.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Reset Token"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Input
            label="New Password"
            type="password"
            required
            hint="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button type="submit" className="w-full" loading={loading}>
            Update Password
          </Button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/login" className="text-brand-600 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
