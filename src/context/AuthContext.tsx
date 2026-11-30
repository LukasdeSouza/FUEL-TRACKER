import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/types';
import { seedSampleData } from '@/services/storageService';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isDemoUser: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  loginAsDemo: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER: User = {
  id: '00000000-0000-0000-0000-000000000001',
  app_metadata: {},
  user_metadata: { full_name: 'Lucas Silva' },
  aud: 'authenticated',
  created_at: new Date().toISOString(),
  email: 'lucas@autofuel.app',
  phone: '',
  role: 'authenticated',
  updated_at: new Date().toISOString(),
};

const DEMO_PROFILE: Profile = {
  id: DEMO_USER.id,
  email: DEMO_USER.email!,
  full_name: 'Lucas Silva',
  preferred_currency: 'BRL',
  distance_unit: 'km',
  volume_unit: 'L',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoUser, setIsDemoUser] = useState(false);

  useEffect(() => {
    // Check if demo user was logged in previously
    const savedDemo = localStorage.getItem('autofuel_is_demo');
    if (savedDemo === 'true') {
      setUser(DEMO_USER);
      setProfile(DEMO_PROFILE);
      setIsDemoUser(true);
      setLoading(false);
      seedSampleData(DEMO_USER.id);
      return;
    }

    // Check active Supabase session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id, session.user.email);
        seedSampleData(session.user.id);
      } else {
        // Automatically activate demo for frictionless first visit if user wants
        setUser(DEMO_USER);
        setProfile(DEMO_PROFILE);
        setIsDemoUser(true);
        seedSampleData(DEMO_USER.id);
      }
      setLoading(false);
    }).catch(() => {
      // Offline fallback: use demo user
      setUser(DEMO_USER);
      setProfile(DEMO_PROFILE);
      setIsDemoUser(true);
      seedSampleData(DEMO_USER.id);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        setUser(session.user);
        setIsDemoUser(false);
        localStorage.removeItem('autofuel_is_demo');
        loadProfile(session.user.id, session.user.email);
        seedSampleData(session.user.id);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async (userId: string, email?: string) => {
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
      if (!error && data) {
        setProfile(data as Profile);
      } else {
        const fallbackProfile: Profile = {
          id: userId,
          email: email || '',
          full_name: email?.split('@')[0] || 'Usuário',
          preferred_currency: 'BRL',
          distance_unit: 'km',
          volume_unit: 'L',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setProfile(fallbackProfile);
      }
    } catch {
      // Profile table might not be loaded yet
      setProfile({
        id: userId,
        email: email || '',
        full_name: email?.split('@')[0] || 'Usuário',
        preferred_currency: 'BRL',
        distance_unit: 'km',
        volume_unit: 'L',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  };

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      if (data.user) {
        setUser(data.user);
        setIsDemoUser(false);
        localStorage.removeItem('autofuel_is_demo');
        await loadProfile(data.user.id, data.user.email);
        await seedSampleData(data.user.id);
      }
      return {};
    } catch (err: any) {
      return { error: err?.message || 'Erro ao realizar login' };
    }
  };

  const signUp = async (email: string, password: string, fullName: string): Promise<{ error?: string }> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (error) return { error: error.message };
      if (data.user) {
        setUser(data.user);
        setIsDemoUser(false);
        localStorage.removeItem('autofuel_is_demo');
        await loadProfile(data.user.id, data.user.email);
        await seedSampleData(data.user.id);
      }
      return {};
    } catch (err: any) {
      return { error: err?.message || 'Erro ao criar conta' };
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('SignOut error', err);
    }
    localStorage.removeItem('autofuel_is_demo');
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsDemoUser(false);
  };

  const loginAsDemo = async () => {
    localStorage.setItem('autofuel_is_demo', 'true');
    setUser(DEMO_USER);
    setProfile(DEMO_PROFILE);
    setIsDemoUser(true);
    await seedSampleData(DEMO_USER.id);
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!profile) return;
    const updated = { ...profile, ...updates, updated_at: new Date().toISOString() };
    setProfile(updated);
    if (!isDemoUser) {
      try {
        await supabase.from('profiles').update(updates).eq('id', profile.id);
      } catch (e) {
        console.warn('Failed to update remote profile', e);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isDemoUser,
        signIn,
        signUp,
        signOut,
        loginAsDemo,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
