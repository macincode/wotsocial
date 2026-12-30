import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { auth } from '../auth';
import { Mail, Lock, ArrowRight, AlertCircle, Loader2, Bot, EyeOff, Eye } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { SelfHostQuickStart } from '../components/SelfHostQuickStart';

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const user = await auth.login(email, password);
      navigate(user.mustChangePassword ? '/profile' : from, { replace: true });
    } catch (err: any) {
      console.error("Login error:", err);
      setError("Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(visible => !visible);
  };
  return (
    <div className="min-h-screen bg-canvas text-ink font-sans flex flex-col justify-between p-4 md:p-8">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between py-2 gap-3">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 bg-accent rounded-xl flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <span className="text-accent-contrast font-serif font-bold text-xl">W</span>
          </div>
          <span className="font-serif text-xl tracking-tight text-ink">WotSocial</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex text-xs font-semibold px-3 py-1 bg-sunk text-ink-2 border border-line rounded-full items-center gap-1.5">
            <Bot className="w-3.5 h-3.5 text-accent" />
            Agentic Social Automation Platform
          </span>
          <ThemeToggle />
        </div>
      </header>

      <div className="w-full max-w-md mx-auto my-auto py-8">
        <div className="bg-surface border border-line rounded-[var(--radius)] p-8 md:p-10 shadow-card space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center mx-auto mb-3">
              <span className="text-accent-contrast font-serif font-bold text-2xl">W</span>
            </div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-ink">Sign in to WotSocial</h1>
            <p className="text-sm text-ink-2">This page is for an existing WotSocial workspace.</p>
          </div>

          {error && (
            <div className="bg-danger-soft border border-danger-line rounded-xl p-3.5 flex items-center gap-3 text-danger text-sm">
              <AlertCircle className="w-5 h-5 text-danger shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="field">
              <label htmlFor="login-email">Email Address</label>
              <div className="relative flex gap-4">

                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" /> 
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input  !pl-11"
                  placeholder="admin@wotsocial.com"
                />
                
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input !pl-11 !pr-12"
                  placeholder="••••••••••••"
                />

                <button
                  type="button"
                  onClick={togglePasswordVisibility}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3 mt-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-line" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface px-3 text-ink-3 font-medium tracking-wider">Or</span>
            </div>
          </div>

          <div className="space-y-3 text-center text-xs leading-relaxed text-ink-2">
            <p>
              First admin: use the password from the server log, or the value set in ADMIN_PASSWORD.
              A generated password must be changed at first sign-in.
            </p>
            <p>
              Invited users: use the temporary password from the admin, then change it on first sign-in.
            </p>
            <div>
              New visitors:{' '}
              <SelfHostQuickStart
                className="font-medium text-accent-ink underline underline-offset-2"
                label="open the self-host quick-start"
              />
              .
            </div>
          </div>
        </div>
      </div>

      <footer className="max-w-6xl w-full mx-auto text-center py-4 text-xs text-ink-3">
        © {new Date().getFullYear()} WotSocial AI Platform. Powered by Gemini & Claude Multi-Agent Automation.
      </footer>
    </div>
  );
}
