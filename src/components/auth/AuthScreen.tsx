import React, { useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  Cloud,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../../firebase';
import { ensureUserProfileDoc } from '../../services/firebaseProjects';
import { UserProfileDoc } from '../../types/workspace';
import { BrandLogo } from '../BrandLogo';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthScreenProps {
  onAuthenticated: (user: User, profile?: UserProfileDoc) => void;
  onContinueLocal?: () => void;
  localProjectCount: number;
  initialMode?: AuthMode;
}

function mapFirebaseAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string };
  const code = errObj?.code ?? '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method > Email/Password).';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    default:
      return errObj?.message || 'Authentication failed. Please try again.';
  }
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  onContinueLocal,
  localProjectCount,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Shared fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isFirebaseConfigured) {
      setErrorMsg('Firebase is not configured yet. Please complete Firebase setup first.');
      return;
    }

    const cleanEmail = email.trim();
    if (!validateEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const profile = await ensureUserProfileDoc(cred.user);
      onAuthenticated(cred.user, profile);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isFirebaseConfigured) {
      setErrorMsg('Firebase is not configured yet. Please complete Firebase setup first.');
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      const profile = await ensureUserProfileDoc(cred.user, cleanName);
      onAuthenticated(cred.user, profile);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isFirebaseConfigured) {
      setErrorMsg('Firebase is not configured yet. Please complete Firebase setup first.');
      return;
    }

    const cleanEmail = email.trim();
    if (!validateEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setSuccessMsg(
        `Password reset email sent to ${cleanEmail}. Check your inbox and spam folder to reset your password.`
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101116] text-white flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/4 w-96 h-96 rounded-full bg-[#2196F3]/[0.1] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 right-1/4 w-96 h-96 rounded-full bg-[#8B5CF6]/[0.1] blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand & Cloud Sync Summary (Desktop) */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-3 justify-center lg:justify-start">
            <BrandLogo size={42} />
            <span className="font-display text-xl font-semibold tracking-tight text-white">
              MindFlow Studio
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
            Think clearly. Sync your mind maps across every device.
          </h1>

          <p className="text-sm sm:text-base text-[#A1A6B8] leading-relaxed max-w-lg mx-auto lg:mx-0">
            Sign in to securely store your interactive mind maps, organizational charts, structured lists, and AI-generated study notes in the cloud.
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-1 max-w-md mx-auto lg:mx-0 text-left">
            <div className="flex items-start gap-3 text-xs sm:text-sm text-[#D1D5DB]">
              <Cloud className="w-4 h-4 text-[#2196F3] shrink-0 mt-0.5" />
              <span>Real-time Cloud Firestore synchronization with offline fallback caching</span>
            </div>
            <div className="flex items-start gap-3 text-xs sm:text-sm text-[#D1D5DB]">
              <Lock className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
              <span>Private per-account storage protected by Firebase Security Rules</span>
            </div>
          </div>

          {localProjectCount > 0 && (
            <div className="inline-flex items-center gap-2 text-xs text-[#A78BFA] bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 rounded-xl px-3.5 py-2">
              <span>
                {localProjectCount} local {localProjectCount === 1 ? 'project' : 'projects'} detected on this browser — you can migrate them right after sign in.
              </span>
            </div>
          )}
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="rounded-2xl bg-[#191B24] border border-white/[0.08] shadow-2xl shadow-black/50 p-6 sm:p-8 space-y-6">
            {/* Mode Switcher Tabs (Sign In / Create Account) */}
            {mode !== 'forgot' && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#101116] border border-white/[0.07]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-[#2196F3] text-white shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                    mode === 'signup'
                      ? 'bg-[#2196F3] text-white shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Header */}
            <div className="space-y-1.5">
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white mb-2 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              )}
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                {mode === 'login'
                  ? 'Welcome back'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h2>
              <p className="text-xs sm:text-sm text-[#9CA3AF]">
                {mode === 'login'
                  ? 'Sign in to access your cloud workspace.'
                  : mode === 'signup'
                    ? 'Start syncing your mind maps and AI notes across devices.'
                    : 'Enter your account email and we will send a password reset link.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-3 text-xs text-red-200 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-3 text-xs text-emerald-200 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="auth-login-email" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-login-password" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer select-none min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-white/20 bg-[#101116] text-[#2196F3] focus:ring-[#2196F3]"
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors min-h-[36px]"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-60 text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Signing In...' : 'Login'}</span>
                </button>

                <p className="text-center text-xs text-[#9CA3AF] pt-1">
                  New to MindFlow Studio?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
                  >
                    Create Account
                  </button>
                </p>
              </form>
            )}

            {/* SIGN UP FORM */}
            {mode === 'signup' && (
              <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="auth-signup-name" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Alex Morgan"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-signup-email" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-signup-password" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="At least 6 characters"
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-signup-confirm" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Re-enter your password"
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white transition-colors"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-60 text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                </button>

                <p className="text-center text-xs text-[#9CA3AF] pt-1">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="auth-forgot-email" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-forgot-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#101116] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-60 text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {submitting ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                  </span>
                </button>
              </form>
            )}

            {onContinueLocal && (
              <div className="pt-3 border-t border-white/[0.07] text-center">
                <button
                  type="button"
                  onClick={onContinueLocal}
                  className="text-xs font-medium text-[#9CA3AF] hover:text-white transition-colors min-h-[36px]"
                >
                  Continue offline in Local Mode
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
