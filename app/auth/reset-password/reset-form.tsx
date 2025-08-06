'use client'

import React, { useState } from 'react';
import { Eye, EyeOff, Mail, Lock, ArrowLeft } from 'lucide-react';
import { requestPasswordReset, updatePassword } from './actions';
import Link from 'next/link';

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-colors focus-within:border-primary focus-within:bg-primary/10">
    {children}
  </div>
);

interface ResetFormProps {
  step: 'request' | 'update';
}

export default function ResetForm({ step }: ResetFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  if (step === 'request') {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Reset Your Password</h1>
          <p className="text-muted-foreground">
            Enter your email address and we'll send you a link to reset your password.
          </p>
        </div>

        <form className="space-y-4">
          <div>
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

          <button
            type="submit"
            formAction={requestPasswordReset}
            className="w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Send Reset Link
          </button>
        </form>

        <div className="text-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
          <Lock className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground">Update Your Password</h1>
        <p className="text-muted-foreground">
          Enter your new password below. Make sure it's secure and easy to remember.
        </p>
      </div>

      <form className="space-y-4">
        <div>
          <label className="text-sm font-medium text-muted-foreground">New Password</label>
          <GlassInputWrapper>
            <div className="relative">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your new password"
                className="w-full bg-transparent text-sm p-4 pr-12 rounded-2xl focus:outline-none"
                required
                minLength={6}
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

        <div>
          <label className="text-sm font-medium text-muted-foreground">Confirm New Password</label>
          <GlassInputWrapper>
            <div className="relative">
              <input
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirm your new password"
                className="w-full bg-transparent text-sm p-4 pr-12 rounded-2xl focus:outline-none"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute inset-y-0 right-3 flex items-center"
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                ) : (
                  <Eye className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                )}
              </button>
            </div>
          </GlassInputWrapper>
        </div>

        <div className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg">
          <p className="font-medium mb-1">Password requirements:</p>
          <ul className="space-y-1">
            <li>• At least 6 characters long</li>
            <li>• Should be unique and not easily guessable</li>
            <li>• Consider using a mix of letters, numbers, and symbols</li>
          </ul>
        </div>

        <button
          type="submit"
          formAction={updatePassword}
          className="w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Update Password
        </button>
      </form>

      <div className="text-center">
        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Login
        </Link>
      </div>
    </div>
  );
}