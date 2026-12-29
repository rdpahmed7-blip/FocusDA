import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api/client.js";
import { supabase } from "../api/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [me, setMe] = useState(null);
  const [aal, setAal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  /** Load the profile of a session; a failure is kept so screens can offer a retry. */
  const refreshMe = useCallback(async (activeSession) => {
    try {
      const profile = await apiRequest("/me", { accessToken: activeSession.access_token });
      const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setAal(data?.currentLevel ?? null);
      setMe(profile);
      setFailed(false);
      return profile;
    } catch (error) {
      setFailed(true);
      throw error;
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setMe(null);
        setAal(null);
      }
      if (event !== "INITIAL_SESSION") return;
      if (!nextSession) {
        setLoading(false);
        return;
      }
      // Supabase calls made inside this callback would wait for it forever.
      setTimeout(() => {
        refreshMe(nextSession)
          .catch(() => null)
          .finally(() => setLoading(false));
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [refreshMe]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setMe(null);
    setAal(null);
  }, []);

  const value = useMemo(
    () => ({ session, me, aal, loading, failed, refreshMe, signOut }),
    [session, me, aal, loading, failed, refreshMe, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
