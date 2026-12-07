import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  roleSlug: string;
  isOwner: boolean;
  permissions: string[];
  gymId: string;
  branchId?: string;
}

export interface GymProfile {
  _id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  country: string;
  phone?: string;
  email: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  businessHours: { openTime: string; closeTime: string; workingDays: string[] };
  membershipDefaults: {
    gracePeriodDays: number;
    autoExpire: boolean;
    expiryReminderDays: number[];
    memberIdPrefix: string;
  };
  notificationPreferences: {
    birthdayEnabled: boolean;
    expiryEnabled: boolean;
    paymentDueEnabled: boolean;
    newMemberEnabled: boolean;
    whatsappProviderConfigured: boolean;
    whatsappApiUrl?: string;
    whatsappPhoneNumberId?: string;
    birthdayTemplate: string;
    expiryTemplate: string;
    paymentReminderTemplate: string;
  };
  receiptSettings: {
    prefix: string;
    footerNote: string;
    gstNumber?: string;
    showLogo: boolean;
  };
  qrSettings: {
    allowManualFallback: boolean;
    requireActiveMembership: boolean;
  };
  biometricSettings: {
    provider: 'none' | 'zkteco_bridge' | 'essl_bridge' | 'webhook';
    status: 'unconfigured' | 'configured';
    webhookEndpointNote?: string;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  gym: GymProfile | null;
  loading: boolean;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (...perms: string[]) => boolean;
  refreshAuth: () => Promise<void>;
  setSession: (user: AuthUser, gym: GymProfile) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [gym, setGym] = useState<GymProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      setGym(res.data.data.gym);
    } catch {
      setUser(null);
      setGym(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const setSession = useCallback((nextUser: AuthUser, nextGym: GymProfile) => {
    setUser(nextUser);
    setGym(nextGym);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setGym(null);
    }
  }, []);

  const hasPermission = useCallback(
    (perm: string) => {
      if (!user) return false;
      if (user.isOwner) return true;
      return user.permissions.includes(perm);
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (...perms: string[]) => {
      if (!user) return false;
      if (user.isOwner) return true;
      return perms.some((p) => user.permissions.includes(p));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        gym,
        loading,
        hasPermission,
        hasAnyPermission,
        refreshAuth,
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
