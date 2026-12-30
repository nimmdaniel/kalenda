import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  getSession,
  signIn as sessionSignIn,
  signOut as sessionSignOut,
  signUp as sessionSignUp,
  updateProfile as sessionUpdateProfile,
  type AuthSession,
  type AuthUser,
} from "./session";

type AuthContextValue = {
  session: AuthSession | null;
  user: AuthUser | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<AuthSession>;
  signUp: (name: string, email: string, password: string) => Promise<AuthSession>;
  signOut: () => void;
  updateProfile: (patch: { name?: string; email?: string }) => AuthSession;
  refresh: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() => getSession());
  const [ready] = useState(true);

  const refresh = useCallback(() => {
    setSessionState(getSession());
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const s = await sessionSignIn(email, password);
    setSessionState(s);
    return s;
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const s = await sessionSignUp(name, email, password);
    setSessionState(s);
    return s;
  }, []);

  const signOut = useCallback(() => {
    sessionSignOut();
    setSessionState(null);
  }, []);

  const updateProfile = useCallback((patch: { name?: string; email?: string }) => {
    const s = sessionUpdateProfile(patch);
    setSessionState(s);
    return s;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      ready,
      signIn,
      signUp,
      signOut,
      updateProfile,
      refresh,
    }),
    [session, ready, signIn, signUp, signOut, updateProfile, refresh],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
