import { Navigate, useRouterState } from "@tanstack/react-router";

import { useAuth } from "../auth/AuthProvider";

/** Gate for `/app/*`: loading → spinner, anonymous → login with redirect. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, ready } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr });

  if (!ready) {
    return (
      <main className="kalenda kalenda-page" style={{ justifyContent: "center" }}>
        <p className="kalenda-muted">Lade Sitzung …</p>
      </main>
    );
  }

  if (!session) {
    const redirect = `${pathname}${search || ""}`;
    return <Navigate to="/login" search={{ redirect }} replace />;
  }

  return children;
}
