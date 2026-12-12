// frontend/app/admin/login/page.js
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import API from '../../../lib/api';
import {
  ArrowLeft,
  Shield,
  Mail,
  Lock,
  User,
  Phone,
  KeyRound,
  AlertCircle,
} from 'lucide-react';

export default function AdminLoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [adminSecret, setAdminSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'login') {
        const { data } = await API.post('/auth/login', { email, password });
        const userObj = data.user || data;

        if (!userObj.isAdmin && userObj.role !== 'admin') {
          setError('Access denied: This account does not have Owner/Admin privileges.');
          setLoading(false);
          return;
        }

        localStorage.setItem('pickle_token', data.token);
        router.push('/admin');
      } else {
        const { data } = await API.post('/auth/register', {
          name,
          email,
          phone,
          password,
          adminSecret: adminSecret || 'OWNER2026',
        });

        localStorage.setItem('pickle_token', data.token);
        router.push('/admin');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Authentication failed. Make sure your backend server is running on port 5000.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-4 py-2 rounded-full transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Storefront</span>
        </Link>

        <div className="bg-white rounded-3xl p-7 sm:p-8 border border-gray-200 shadow-sm space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 bg-red-800 text-white rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <Shield size={24} />
            </div>
            <h1 className="text-xl font-black text-gray-900">Owner Control Portal</h1>
            <p className="text-xs text-gray-500">
              {mode === 'login'
                ? 'Sign in with your store administrator credentials'
                : 'Register a new store owner / manager account'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-black rounded-xl transition ${
                mode === 'login'
                  ? 'bg-red-800 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Owner Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-black rounded-xl transition ${
                mode === 'register'
                  ? 'bg-red-800 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Register Owner
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold p-3 rounded-2xl flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {mode === 'register' && (
              <>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Owner Full Name *</label>
                  <div className="relative">
                    <User size={15} className="absolute left-3.5 top-3 text-gray-400" />
                    <input
                      type="text"
                      required
                      placeholder="Enter owner name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">10-Digit Phone *</label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-3 text-gray-400" />
                    <input
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="font-bold text-gray-700 block mb-1">Admin Email *</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="email"
                  required
                  placeholder="owner@chickenpicklestore.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-gray-700 block mb-1">Password *</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="font-bold text-gray-700 block mb-1">
                  Owner Secret Code *
                </label>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="password"
                    required
                    placeholder="Enter ADMIN_SECRET from backend .env"
                    value={adminSecret}
                    onChange={(e) => setAdminSecret(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Matches <code>ADMIN_SECRET</code> in your backend <code>.env</code> (any code works if unset locally).
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3 rounded-2xl text-xs transition shadow-sm disabled:opacity-50"
            >
              {loading
                ? 'Verifying...'
                : mode === 'login'
                ? 'Access Admin Dashboard'
                : 'Create Owner Account'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}