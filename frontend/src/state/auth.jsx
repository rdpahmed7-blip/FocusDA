import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";
import { supabase } from "../api/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [me, setMe] = useState(null);
  const [aal, setAal] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  const refreshMe = useCallback(async (activeSession) => {
    if (!activeSession?.access_token) {
      setMe(null);
      setAal(null);
      return null;
    }

    const profileData = await apiRequest("/api/v1/me", {
      accessToken: activeSession.access_token,
    });
    setMe(profileData);

    if (supabase) {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setAal(aalData?.currentLevel || null);
    }
    return profileData;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const nextSession = data.session || null;
      setSession(nextSession);
      if (nextSession) {
        try {
          await refreshMe(nextSession);
        } catch {
          setMe(null);
        }
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        try {
          await refreshMe(nextSession);
        } catch {
          setMe(null);
        }
      } else {
        setMe(null);
        setAal(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [refreshMe]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setMe(null);
    setAal(null);
  }, []);

  const value = {
    session,
    me,
    aal,
    loading,
    refreshMe,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
