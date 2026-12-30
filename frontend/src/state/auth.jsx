import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiRequest } from "../api/client.js";
import { supabase } from "../api/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [me, setMe] = useState(null);
  const [aal, setAal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(null);
  // Role of the person whose session ended without their asking, so they can log in again.
  const [endedRole, setEndedRole] = useState(null);
  // Set from logging out until the goodbye page opens, so that no guard opens the login first.
  const [farewell, setFarewell] = useState(null);
  const role = useRef(null);
  const leaving = useRef(false);

  /** Load the profile of a session; a failure is kept so screens can offer a retry. */
  const refreshMe = useCallback(async (activeSession) => {
    try {
      const profile = await apiRequest("/me", { accessToken: activeSession.access_token });
      const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setAal(data?.currentLevel ?? null);
      role.current = profile.profile.role;
      setMe(profile);
      setFailure(null);
      return profile;
    } catch (error) {
      setFailure(error);
      throw error;
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        setEndedRole(null);
      } else {
        if (event === "SIGNED_OUT" && !leaving.current) setEndedRole(role.current);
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

  const signOut = useCallback(async (words = null) => {
    leaving.current = true;
    setFarewell(words);
    await supabase.auth.signOut();
    leaving.current = false;
    setSession(null);
    setMe(null);
    setAal(null);
  }, []);

  /** Close a session the server no longer accepts, or one left idle for too long. */
  const endSession = useCallback(() => supabase.auth.signOut({ scope: "local" }), []);

  const clearFarewell = useCallback(() => setFarewell(null), []);

  const value = useMemo(
    () => ({
      session,
      me,
      aal,
      loading,
      failure,
      endedRole,
      farewell,
      refreshMe,
      signOut,
      endSession,
      clearFarewell,
    }),
    [
      session,
      me,
      aal,
      loading,
      failure,
      endedRole,
      farewell,
      refreshMe,
      signOut,
      endSession,
      clearFarewell,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
