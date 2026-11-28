// frontend/app/login/page.js
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import API from '../../lib/api';
import {
  ArrowLeft,
  Mail,
  Lock,
  User,
  Phone,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function CustomerAuthPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [forgotStep, setForgotStep] = useState(1); // 1 = send code, 2 = verify & reset

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const router = useRouter();

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, phone, password };

      const { data } = await API.post(endpoint, payload);
      const userObj = data.user || data;

      localStorage.setItem('customer_token', data.token);
      localStorage.setItem('customer_user', JSON.stringify(userObj));
      window.dispatchEvent(new Event('auth-change'));

      router.push('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setDevOtpHint('');

    try {
      const { data } = await API.post('/auth/forgot-password', { email });
      setSuccessMsg(data.message);
      if (data.devOtp) {
        setDevOtpHint(data.devOtp);
      }
      setForgotStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const { data } = await API.post('/auth/reset-password', {
        email,
        otp,
        newPassword,
      });
      setSuccessMsg(data.message);
      setOtp('');
      setNewPassword('');
      setDevOtpHint('');
      setForgotStep(1);
      setMode('login');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-amber-50 text-gray-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-4 py-2 rounded-full transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Storefront</span>
        </Link>

        <div className="bg-white rounded-3xl p-7 sm:p-8 border border-amber-200 shadow-sm space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-black text-red-800 tracking-wide">
              CHICKEN PICKLE STORE
            </h1>
            <p className="text-xs text-gray-500">
              {mode === 'login'
                ? 'Sign in to track orders, save wishlists & reorder fast'
                : mode === 'register'
                ? 'Create your customer account in seconds'
                : 'Reset your forgotten password'}
            </p>
          </div>

          {/* Mode Switcher Tabs (Login / Register) */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 bg-amber-50 p-1 rounded-2xl border border-amber-200">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`py-2 text-xs font-black rounded-xl transition ${
                  mode === 'login'
                    ? 'bg-red-800 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`py-2 text-xs font-black rounded-xl transition ${
                  mode === 'register'
                    ? 'bg-red-800 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold p-3 rounded-2xl flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold p-3 rounded-2xl flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {devOtpHint && (
            <div className="bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold p-3 rounded-2xl">
              Demo Mode OTP (SMTP not configured):{' '}
              <span className="font-mono font-black text-sm">{devOtpHint}</span>
            </div>
          )}

          {/* LOGIN OR REGISTER FORM */}
          {mode !== 'forgot' ? (
            <form onSubmit={handleAuthSubmit} className="space-y-3.5 text-xs">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Full Name *</label>
                    <div className="relative">
                      <User size={15} className="absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="text"
                        required
                        placeholder="Enter your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 block mb-1">
                      10-Digit Mobile Number *
                    </label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="tel"
                        required
                        pattern="[0-9]{10}"
                        placeholder="9876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="font-bold text-gray-700 block mb-1">Email Address *</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-gray-700">Password *</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotStep(1);
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="text-[11px] font-bold text-red-800 hover:underline"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3 rounded-2xl text-xs transition shadow-sm disabled:opacity-50"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>
            </form>
          ) : forgotStep === 1 ? (
            /* FORGOT PASSWORD STEP 1: REQUEST OTP */
            <form onSubmit={handleSendResetCode} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">Registered Email *</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="email"
                    required
                    placeholder="Enter your registered email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3 rounded-2xl text-xs transition disabled:opacity-50"
              >
                {loading ? 'Sending Code...' : 'Send 6-Digit Reset Code'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="w-full text-center text-xs font-bold text-gray-600 hover:text-red-800 pt-1"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            /* FORGOT PASSWORD STEP 2: ENTER OTP & NEW PASSWORD */
            <form onSubmit={handleResetPassword} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">6-Digit Code *</label>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">New Password *</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-amber-50/40 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3 rounded-2xl text-xs transition disabled:opacity-50"
              >
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>

              <button
                type="button"
                onClick={() => setForgotStep(1)}
                className="w-full text-center text-xs font-bold text-gray-600 hover:text-red-800 pt-1"
              >
                Resend Code
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}