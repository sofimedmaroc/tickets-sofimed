'use client'

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader, LockKeyhole, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { login, signup } from './actions';
import Link from 'next/link';

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
    {children}
  </div>
);

interface LoginFormProps {
  onResetPassword?: () => void;
}

export default function LoginForm({ onResetPassword }: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Handle any URL error messages on initial load by showing a toast
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const error = urlParams.get('error');
      const message = urlParams.get('message');
      
      if (error) {
        toast.error(error);
        // Clean the URL
        const url = new URL(window.location.href);
        url.searchParams.delete('error');
        window.history.replaceState({}, '', url.toString());
      }
      
      if (message) {
        toast.success(message);
        // Clean the URL
        const url = new URL(window.location.href);
        url.searchParams.delete('message');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, []);

  const handleLogin = async (formData: FormData) => {
    if (isLoading) return;
    
    console.log('🔄 Starting login, setting loading to true');
    setIsLoading(true);
    
    // Give React time to render the loading state
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const loadingToast = toast.loading('Signing in...');
    
    try {
      console.log('📤 Calling login...');
      const result = await login(formData);
      console.log('📥 Login result received:', result);
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast });
        setIsLoading(false);
        return;
      }
      
      if (result?.success) {
        toast.success('Bienvenue de nouveau ! 👋', { id: loadingToast });
        
        // If the action indicates we should redirect, wait for the toast to show
        if (result.shouldRedirect) {
          setTimeout(() => {
            window.location.href = '/dashboard';
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Invalid login credentials. Please try again.', { id: loadingToast });
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const formData = new FormData(e.currentTarget)
      handleLogin(formData)
    }} className="space-y-5">
      <div className="animate-element animate-delay-300">
        <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-slate-700">Email</label>
        <GlassInputWrapper>
          <div className="relative">
            <Mail aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Entrer votre email"
              className="w-full rounded-xl bg-transparent py-3.5 pl-12 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              required
            />
          </div>
        </GlassInputWrapper>
      </div>

      <div className="animate-element animate-delay-400">
        <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-slate-700">Mot de passe</label>
        <GlassInputWrapper>
          <div className="relative">
            <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Entrer votre mot de passe"
              className="w-full rounded-xl bg-transparent py-3.5 pl-12 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-3 flex items-center rounded-md text-slate-500 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
              ) : (
                <Eye className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
              )}
            </button>
          </div>
        </GlassInputWrapper>
      </div>

      <div className="animate-element animate-delay-500 flex items-center justify-between text-sm">
        <Link
          href="/auth/reset-password"
          className="ml-auto font-medium text-blue-700 transition-colors hover:underline"
        >
          Mot de passe oublié ?
        </Link>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="animate-element animate-delay-600 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3.5 font-semibold text-white shadow-lg shadow-blue-700/20 transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading && <Loader className="h-4 w-4 animate-spin" />}
        {isLoading ? 'Connexion...' : 'Se connecter'}
      </button>

      {/* Optional signup button - can be uncommented if needed */}
      {/* <button
        type="submit"
        formAction={signup}
        className="animate-element animate-delay-700 w-full rounded-2xl border border-border py-4 font-medium hover:bg-secondary transition-colors"
      >
        Sign Up
      </button> */}
    </form>
  );
}