'use client'

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader } from 'lucide-react';
import toast from 'react-hot-toast';
import { login, signup } from './actions';
import Link from 'next/link';

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-colors focus-within:border-primary focus-within:bg-primary/10">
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
        <label className="text-sm font-medium text-muted-foreground">Email</label>
        <GlassInputWrapper>
          <input
            name="email"
            type="email"
            placeholder="Entrer votre email"
            className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
            required
          />
        </GlassInputWrapper>
      </div>

      <div className="animate-element animate-delay-400">
        <label className="text-sm font-medium text-muted-foreground">Mot de passe</label>
        <GlassInputWrapper>
          <div className="relative">
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Entrer votre mot de passe"
              className="w-full bg-transparent text-sm p-4 pr-12 rounded-2xl focus:outline-none"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-3 flex items-center"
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
          className="hover:underline text-primary transition-colors ml-auto"
        >
          Mot de passe oublié ?
        </Link>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="animate-element animate-delay-600 w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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