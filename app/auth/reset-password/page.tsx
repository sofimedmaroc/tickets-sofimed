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
                <h2 className="text-3xl font-bold text-foreground">Réinitialisation de Mot de Passe Sécurisée</h2>
                <p className="text-muted-foreground text-lg">
                  Votre sécurité de compte est notre priorité. Nous vous aiderons à vous reconnecter de manière sûre.
                </p>
              </div>
              
              <div className="space-y-4 text-left max-w-md mx-auto">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">1</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Entrez votre adresse email</h3>
                    <p className="text-sm text-muted-foreground">Nous enverrons un lien de réinitialisation sécurisé à votre adresse email.</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">2</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Vérifiez votre email</h3>
                    <p className="text-sm text-muted-foreground">Cliquez sur le lien dans votre email pour réinitialiser votre mot de passe.</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-sm font-semibold text-primary">3</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Créez un nouveau mot de passe</h3>
                    <p className="text-sm text-muted-foreground">Définissez un mot de passe fort et sécurisé pour votre compte.</p>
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