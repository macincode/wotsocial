import { Navigate, useLocation } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { auth } from '../auth';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [ready, setReady] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setIsAuthenticated(!!user);
      setMustChangePassword(Boolean(user?.mustChangePassword));
    });

    // A stored token may have expired or been revoked while the tab was
    // closed. Ask the server rather than trusting what is in localStorage —
    // the gate itself is only a redirect; the API is the real boundary.
    void auth.refresh().finally(() => setReady(true));

    return () => unsubscribe();
  }, []);

  if (!ready || isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="w-8 h-8 border-4 border-ink border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (mustChangePassword && location.pathname !== '/profile') {
    return <Navigate to="/profile" replace />;
  }

  return <>{children}</>;
}
