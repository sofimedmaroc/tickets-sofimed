import React from 'react';
import ResetForm from './reset-form';

interface ResetPasswordPageProps {
  searchParams: Promise<{
    step?: 'request' | 'update'
    error?: string
    message?: string
  }>
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { step = 'request', error, message } = await searchParams
  
  return (
    <div className="min-h-screen bg-background">
      {/* Error/Success Messages */}
      {error && (
        <div className="fixed top-4 right-4 z-50 max-w-sm p-4 bg-red-50 border border-red-200 rounded-lg shadow-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
      {message && (
        <div className="fixed top-4 right-4 z-50 max-w-sm p-4 bg-green-50 border border-green-200 rounded-lg shadow-lg">
          <p className="text-sm text-green-800">{message}</p>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-h-screen">
        {/* Left side - Form */}
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="w-full max-w-md">
            <ResetForm step={step} />
          </div>
        </div>

        {/* Right side - Decorative */}
        <div className="hidden lg:flex flex-1 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent" />
          <div className="relative z-10 flex flex-col justify-center p-12 text-center">
            <div className="space-y-6">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-foreground">Secure Password Reset</h2>
                <p className="text-muted-foreground text-lg">
                  Your account security is our priority. We'll help you get back in safely.
                </p>
              </div>
              
              <div className="space-y-4 text-left max-w-md mx-auto">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">1</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Enter Your Email</h3>
                    <p className="text-sm text-muted-foreground">We'll send a secure reset link to your email address.</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">2</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Check Your Email</h3>
                    <p className="text-sm text-muted-foreground">Click the link in your email to reset your password.</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">3</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Create New Password</h3>
                    <p className="text-sm text-muted-foreground">Set a strong, secure password for your account.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}