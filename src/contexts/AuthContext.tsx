import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type AppRole = 'user' | 'admin' | 'auditor' | 'superadmin';

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  pin_hash: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: AppRole | null;
  loading: boolean;
  isPinVerified: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  verifyPin: (pin: string) => Promise<boolean>;
  setPin: (pin: string) => Promise<void>;
  resetPinVerification: () => void;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPinVerified, setIsPinVerified] = useState(false);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Defer profile/role fetching to avoid blocking
          setTimeout(async () => {
            await fetchProfile(session.user.id);
            await fetchRole(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setRole(null);
          setIsPinVerified(false);
        }
        
        setLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchProfile(session.user.id);
        fetchRole(session.user.id);
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    const useLocal = import.meta.env.VITE_USE_LOCAL_API === 'true';

    if (useLocal) {
      try {
        const api = import.meta.env.VITE_LOCAL_API_URL || 'http://localhost:4000';
        const res = await fetch(`${api}/profiles/${userId}`);
        const json = await res.json();
        if (res.ok && json.profile) {
          setProfile(json.profile as Profile);
          try {
            const stored = sessionStorage.getItem(`isPinVerified:${userId}`);
            if (stored === '1') setIsPinVerified(true);
          } catch (err) {}
        } else if (res.ok && !json.profile) {
          // If profile missing in local DB, try to create it using Supabase user metadata (full_name)
          try {
            const { data: { user } } = await supabase.auth.getUser();
            const fullName = (user?.user_metadata as any)?.full_name ?? null;
            const createRes = await fetch(`${api}/profiles/${userId}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ full_name: fullName }),
            });
            if (createRes.ok) {
              const created = await createRes.json();
              if (created.profile) setProfile(created.profile as Profile);
            }
          } catch (err) {
            // ignore
          }
        }
      } catch (err) {
        console.error('Failed to fetch profile from local API', err);
      }
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
      // Enforce block: signed-in users with is_active=false get logged out
      if ((data as Profile).is_active === false) {
        await supabase.auth.signOut();
        setProfile(null);
        setRole(null);
        try {
          const { toast } = await import('sonner');
          toast.error('Ваш аккаунт заблокирован администратором');
        } catch {}
        return;
      }
      try {
        const stored = sessionStorage.getItem(`isPinVerified:${userId}`);
        if (stored === '1') setIsPinVerified(true);
      } catch (err) {}
    }
  };

  const fetchRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error && data) {
      setRole(data.role as AppRole);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { error };
    }

    // Check active flag right after sign-in
    try {
      const { data: { user: u } } = await supabase.auth.getUser();
      if (u) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('is_active')
          .eq('user_id', u.id)
          .maybeSingle();
        if (prof && prof.is_active === false) {
          await supabase.auth.signOut();
          return { error: new Error('Ваш аккаунт заблокирован администратором') };
        }
      }
    } catch {}

    return { error: null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName,
        },
      },
    });

    if (error) {
      return { error };
    }

    // If using local API, create a profile record for this user if we have a session
    const useLocal = import.meta.env.VITE_USE_LOCAL_API === 'true';
    if (useLocal) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData?.session?.user;
        if (user) {
          const api = import.meta.env.VITE_LOCAL_API_URL || 'http://localhost:4000';
          await fetch(`${api}/profiles/${user.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ full_name: fullName || null }),
          });
        }
      } catch (err) {
        console.warn('Failed to create local profile after signup', err);
      }
    }

    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsPinVerified(false);
    try {
      if (user?.id) sessionStorage.removeItem(`isPinVerified:${user.id}`);
    } catch (err) {}
  };

  const verifyPinFn = async (pin: string): Promise<boolean> => {
    if (!profile?.pin_hash) {
      // No PIN set, consider it verified
      setIsPinVerified(true);
      try {
        if (user?.id) sessionStorage.setItem(`isPinVerified:${user.id}`, '1');
      } catch (err) {}
      return true;
    }

    const { hashPin } = await import('@/lib/crypto');
    const hashedPin = await hashPin(pin);
    
    if (hashedPin === profile.pin_hash) {
      setIsPinVerified(true);
      try {
        if (user?.id) sessionStorage.setItem(`isPinVerified:${user.id}`, '1');
      } catch (err) {}
      return true;
    }
    
    return false;
  };

  const setPin = async (pin: string) => {
    if (!user) return;
    
    const { hashPin } = await import('@/lib/crypto');
    const hashedPin = await hashPin(pin);
    const useLocal = import.meta.env.VITE_USE_LOCAL_API === 'true';

    if (useLocal) {
      try {
        const api = import.meta.env.VITE_LOCAL_API_URL || 'http://localhost:4000';
        await fetch(`${api}/profiles/${user.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin_hash: hashedPin }),
        });
        await fetchProfile(user.id);
        return;
      } catch (err) {
        console.error('Failed to set PIN on local API', err);
      }
    }

    await supabase
      .from('profiles')
      .update({ pin_hash: hashedPin })
      .eq('user_id', user.id);

    await fetchProfile(user.id);
  };

  const resetPinVerification = () => {
    setIsPinVerified(false);
    try {
      if (user?.id) sessionStorage.removeItem(`isPinVerified:${user.id}`);
    } catch (err) {}
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;
    const useLocal = import.meta.env.VITE_USE_LOCAL_API === 'true';

    if (useLocal) {
      try {
        const api = import.meta.env.VITE_LOCAL_API_URL || 'http://localhost:4000';
        await fetch(`${api}/profiles/${user.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });
        await fetchProfile(user.id);
        return;
      } catch (err) {
        console.error('Failed to update profile on local API', err);
      }
    }

    await supabase
      .from('profiles')
      .update(updates)
      .eq('user_id', user.id);

    await fetchProfile(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        loading,
        isPinVerified,
        signIn,
        signUp,
        signOut,
        verifyPin: verifyPinFn,
        setPin,
        resetPinVerification,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
