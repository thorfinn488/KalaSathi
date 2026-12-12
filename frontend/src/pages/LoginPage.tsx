import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../api/client';
import { OtpVerificationCard } from '../components/ui/OtpVerificationCard';
import {
  Phone,
  Mail,
  Lock,
  LogIn,
  UserCheck,
  Sparkles,
  AlertCircle,
  Shield,
  Store,
  Palette,
  ShieldCheck,
  Award,
  KeyRound,
  Fingerprint,
} from 'lucide-react';

interface LoginPageProps {
  onSuccess: () => void;
  onNavigateRegister: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigateRegister }) => {
  const {
    login,
    sessionError,
    biometricLoginEnabled,
    unlockWithBiometrics,
  } = useAuth();
  const { t } = useLanguage();
  const showDemoProfiles = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true';

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuickRole, setActiveQuickRole] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password');
  const [otpChannel, setOtpChannel] = useState<'phone' | 'email'>('phone');
  const [otpDestination, setOtpDestination] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [simulatedCode, setSimulatedCode] = useState<string | undefined>(undefined);
  const [otpVerifiedMsg, setOtpVerifiedMsg] = useState<string | null>(null);

  const handlePasswordSubmit = async (
    e?: React.FormEvent,
    customPhone?: string,
    customPassword?: string
  ) => {
    if (e) e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login((customPhone ?? phone).trim(), customPassword ?? password);
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
      setActiveQuickRole(null);
    }
  };

  const handleInstantDemoLogin = async (demoPhone: string, roleName: string) => {
    setPhone(demoPhone);
    setPassword('Password123');
    setActiveQuickRole(roleName);
    await handlePasswordSubmit(undefined, demoPhone, 'Password123');
  };

  const handleBiometricUnlock = async () => {
    setSubmitting(true);
    await unlockWithBiometrics();
    setSubmitting(false);
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setOtpVerifiedMsg(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        channel: 'phone' | 'email';
        destination: string;
        delivered: boolean;
        provider: string;
        simulated_code?: string | null;
      }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          channel: otpChannel,
          destination: otpDestination.trim(),
        }),
      });
      setSimulatedCode(res.simulated_code ?? undefined);
      setOtpSent(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        verified: boolean;
        auth?: { user_id: string; name: string; role: string; token: string } | null;
      }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          channel: otpChannel,
          destination: otpDestination.trim(),
          code,
        }),
      });
      setOtpSent(false);
      if (res.auth?.token) {
        localStorage.setItem('kalagiri_auth_token', res.auth.token);
        onSuccess();
        window.location.reload();
        return;
      }
      setOtpVerifiedMsg(`Verified ${otpDestination.trim()}! Please sign in or register with your password.`);
      if (otpChannel === 'phone') {
        setPhone(otpDestination.trim());
      }
      setAuthMode('password');
    } catch (err: any) {
      setError(err?.message || 'Invalid verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 sm:p-6 lg:p-8 bg-heritage-ivory font-sans relative overflow-hidden">
      <div className="absolute inset-0 bg-hero-woven-bg opacity-15 pointer-events-none" />
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-indigoCraft-600/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-5xl rounded-3xl border border-heritage-sand bg-white shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 text-heritage-navy">
        {/* Left Showcase Panel */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-gradient-to-br from-heritage-surface-strong via-heritage-primary to-slate-950 text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-hero-woven-bg opacity-10 pointer-events-none" />
          <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-heritage-gold-light backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              National Artisan Portal
            </div>
            <h2 className="text-3xl font-black font-serif leading-tight text-white">
              Empowering India&apos;s Living Master Crafts.
            </h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              Direct cluster access, fair-trade valuation, and institutional B2B procurement without intermediaries.
            </p>
          </div>

          <div className="relative z-10 my-8 rounded-2xl border border-white/15 bg-white/5 backdrop-blur-md p-4 space-y-3 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/20 bg-stone-900 shrink-0">
                <img
                  src="/images/2adeba65-a3b6-448a-88bb-71068feed09a.jpg"
                  alt="Mithila Folk Painting"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">Madhubani Heritage Cluster</p>
                <p className="text-[10px] text-amber-300 font-medium">Certified GI Tag · Bihar</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                Active
              </span>
            </div>
            <p className="text-[11px] text-stone-300 italic leading-relaxed">
              &quot;Fair pricing gives our cooperative the financial security to train the next generation of women artisans.&quot;
            </p>
            <p className="text-[10px] text-stone-400 font-semibold">— Sita Devi Mahila Samooh</p>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-3 pt-4 border-t border-white/15 text-xs">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-heritage-gold-light shrink-0" />
              <div>
                <p className="font-bold text-white text-[11px]">24+ GI Clusters</p>
                <p className="text-[9px] text-stone-400">Government Verified</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-white text-[11px]">Escrow Secured</p>
                <p className="text-[9px] text-stone-400">40% Upfront Advance</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Authentication Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-heritage-navy text-heritage-gold font-serif font-black text-xl flex items-center justify-center shadow-md">
                  क
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black font-serif text-heritage-navy">
                    {t.appName}
                  </h1>
                  <p className="text-[11px] text-stone-500 font-medium">Artisan &amp; Buyer Portal</p>
                </div>
              </div>

              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-heritage-ivory border border-heritage-sand text-[10px] font-bold text-terracotta-600">
                <KeyRound className="w-3 h-3" />
                Verified JWT Auth
              </span>
            </div>
          </div>

          {otpVerifiedMsg && (
            <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl flex items-start gap-2.5 text-emerald-800 text-xs" role="status">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{otpVerifiedMsg}</p>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-2xl flex items-start gap-2.5 text-rose-800 text-xs" role="alert">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{error}</p>
            </div>
          )}

          {sessionError && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900" role="alert">
              {sessionError}
            </div>
          )}

          {biometricLoginEnabled && (
            <button
              type="button"
              onClick={() => void handleBiometricUnlock()}
              disabled={submitting}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-heritage-border bg-heritage-ivory px-4 py-3 text-sm font-bold text-heritage-navy disabled:opacity-60"
            >
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
              {submitting ? 'Verifying…' : 'Continue with biometrics'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-heritage-bg/70 border border-heritage-border">
            <button
              type="button"
              onClick={() => { setAuthMode('password'); setError(null); }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                authMode === 'password'
                  ? 'bg-white text-heritage-navy shadow-xs'
                  : 'text-stone-500 hover:text-heritage-navy'
              }`}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('otp'); setError(null); }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                authMode === 'otp'
                  ? 'bg-white text-heritage-navy shadow-xs'
                  : 'text-stone-500 hover:text-heritage-navy'
              }`}
            >
              Verify Phone / Email OTP
            </button>
          </div>

          {authMode === 'otp' ? (
            otpSent ? (
              <OtpVerificationCard
                channel={otpChannel}
                destination={otpDestination.trim()}
                expectedCode={simulatedCode}
                onVerify={handleVerifyOtp}
                onResend={() => handleSendOtp()}
                onBack={() => { setOtpSent(false); setError(null); }}
                loading={submitting}
                error={error}
              />
            ) : (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { setOtpChannel('phone'); setOtpDestination(''); setError(null); }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      otpChannel === 'phone'
                        ? 'border-terracotta-500 bg-amber-50/60 text-terracotta-700'
                        : 'border-heritage-border bg-white text-stone-600'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" /> Phone SMS
                  </button>
                  <button
                    type="button"
                    onClick={() => { setOtpChannel('email'); setOtpDestination(''); setError(null); }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      otpChannel === 'email'
                        ? 'border-terracotta-500 bg-amber-50/60 text-terracotta-700'
                        : 'border-heritage-border bg-white text-stone-600'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" /> Email
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1">
                    {otpChannel === 'phone' ? 'Phone Number' : 'Email Address'}
                  </label>
                  <div className="relative">
                    {otpChannel === 'phone' ? (
                      <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                    ) : (
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                    )}
                    <input
                      type={otpChannel === 'phone' ? 'tel' : 'email'}
                      required
                      value={otpDestination}
                      onChange={(e) => setOtpDestination(e.target.value)}
                      placeholder={otpChannel === 'phone' ? 'Enter 10-digit phone number' : 'Enter your email address'}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-heritage-border bg-heritage-bg/50 text-heritage-navy font-medium text-sm focus:border-terracotta-500 focus:bg-white outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 bg-gradient-to-r from-terracotta-500 to-amber-600 hover:from-terracotta-600 hover:to-amber-700 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  {submitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                </button>
              </form>
            )
          ) : (

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {showDemoProfiles && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-terracotta-600 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                    Dev Demo Accounts
                  </span>
                  <span className="text-[10px] text-stone-500">DEV only</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleInstantDemoLogin('9811122233', 'artisan')}
                    className="p-2 rounded-xl border border-amber-200 bg-white hover:border-amber-400 text-left transition-all active:scale-95 disabled:opacity-50 shadow-xs"
                  >
                    <Palette className="w-3.5 h-3.5 text-amber-600 mb-1" />
                    <p className="text-[11px] font-bold text-heritage-navy leading-tight">Sunita Devi</p>
                    <p className="text-[9px] text-amber-700 font-semibold">Artisan</p>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleInstantDemoLogin('9844455566', 'buyer')}
                    className="p-2 rounded-xl border border-indigo-200 bg-white hover:border-indigo-400 text-left transition-all active:scale-95 disabled:opacity-50 shadow-xs"
                  >
                    <Store className="w-3.5 h-3.5 text-indigoCraft-600 mb-1" />
                    <p className="text-[11px] font-bold text-heritage-navy leading-tight">FabIndia</p>
                    <p className="text-[9px] text-indigoCraft-600 font-semibold">Retail Buyer</p>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleInstantDemoLogin('9876543210', 'admin')}
                    className="p-2 rounded-xl border border-emerald-200 bg-white hover:border-emerald-400 text-left transition-all active:scale-95 disabled:opacity-50 shadow-xs"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-600 mb-1" />
                    <p className="text-[11px] font-bold text-heritage-navy leading-tight">Handloom</p>
                    <p className="text-[9px] text-emerald-700 font-semibold">Admin</p>
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => handlePasswordSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1">
                  {t.phone}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter registered phone number"
                    autoComplete="tel"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-heritage-border bg-heritage-bg/50 text-heritage-navy font-medium text-sm focus:border-terracotta-500 focus:bg-white outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1">
                  {t.password}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-heritage-border bg-heritage-bg/50 text-heritage-navy font-medium text-sm focus:border-terracotta-500 focus:bg-white outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-gradient-to-r from-terracotta-500 to-amber-600 hover:from-terracotta-600 hover:to-amber-700 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm active:scale-98 disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? (activeQuickRole ? `Authenticating as ${activeQuickRole}...` : 'Signing In...') : t.login}
              </button>
            </form>
          </motion.div>
          )}

          <div className="pt-4 border-t border-heritage-border/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <p className="text-stone-500">
              New to KalaSathi?{' '}
              <button
                type="button"
                onClick={onNavigateRegister}
                className="font-bold text-terracotta-600 hover:text-terracotta-700 hover:underline inline-flex items-center gap-1 ml-1"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {t.register}
              </button>
            </p>
            <span className="text-[11px] text-stone-400">
              BCrypt Protected · Fair Trade Verified
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
