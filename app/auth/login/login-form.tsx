'use client'

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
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

  return (
    <form className="space-y-5">
      <div className="animate-element animate-delay-300">
        <label className="text-sm font-medium text-muted-foreground">Email Address</label>
        <GlassInputWrapper>
          <input
            name="email"
            type="email"
            placeholder="Enter your email address"
            className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
            required
          />
        </GlassInputWrapper>
      </div>

      <div className="animate-element animate-delay-400">
        <label className="text-sm font-medium text-muted-foreground">Password</label>
        <GlassInputWrapper>
          <div className="relative">
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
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
          Reset password
        </Link>
      </div>

      <button
        type="submit"
        formAction={login}
        className="animate-element animate-delay-600 w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        Sign In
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