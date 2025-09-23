'use client'

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Mail, Lock, ArrowLeft, Loader } from 'lucide-react';
import toast from 'react-hot-toast';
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

  const handlePasswordReset = async (formData: FormData) => {
    if (isLoading) return;
    
    const loadingToast = toast.loading('Sending reset link...');
    setIsLoading(true);
    
    try {
      const result = await requestPasswordReset(formData);
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast });
        setIsLoading(false);
        return;
      }
      
      if (result?.success) {
        toast.success('Lien de réinitialisation envoyé ! Vérifiez votre email 📧', { id: loadingToast });
        // Form will stay on the same page - user needs to check email
      }
    } catch (error) {
      console.error('Erreur lors de l\'envoi du lien de réinitialisation:', error);
      toast.error('Impossible d\'envoyer le lien de réinitialisation. Veuillez réessayer.', { id: loadingToast });
      setIsLoading(false);
    }
  };

  const handlePasswordUpdate = async (formData: FormData) => {
    if (isLoading) return;
    
    const loadingToast = toast.loading('Updating password...');
    setIsLoading(true);
    
    try {
      const result = await updatePassword(formData);
      
      if (result?.error) {
        toast.error(result.error, { id: loadingToast });
        setIsLoading(false);
        return;
      }
      
      if (result?.success) {
        toast.success('Mot de passe mis à jour avec succès ! 🎉', { id: loadingToast });
        
        // If the action indicates we should redirect, wait for the toast to show
        if (result.shouldRedirect) {
          setTimeout(() => {
            window.location.href = '/auth/login';
          }, 2000);
        }
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour du mot de passe:', error);
      toast.error('Impossible de mettre à jour le mot de passe. Veuillez réessayer.', { id: loadingToast });
      setIsLoading(false);
    }
  };

  if (step === 'request') {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Réinitialiser le Mot de Passe</h1>
          <p className="text-muted-foreground">
            Entrez votre adresse email et nous vous enverrons un lien pour réinitialiser votre mot de passe.
          </p>
        </div>

        <form onSubmit={(e) => {
          e.preventDefault()
          const formData = new FormData(e.currentTarget)
          handlePasswordReset(formData)
        }} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-muted-foreground">Email</label>
            <GlassInputWrapper>
              <input
                name="email"
                type="email"
                placeholder="Entrez votre adresse email"
                className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
                required
              />
            </GlassInputWrapper>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading && <Loader className="h-4 w-4 animate-spin" />}
            {isLoading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
          </button>
        </form>

        <div className="text-center">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à la connexion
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
        <h1 className="text-2xl font-semibold text-foreground">Réinitialiser le Mot de Passe</h1>
        <p className="text-muted-foreground">
          Entrez votre nouveau mot de passe ci-dessous. Assurez-vous qu'il est sécurisé et facile à retenir.
        </p>
      </div>

      <form onSubmit={(e) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        handlePasswordUpdate(formData)
      }} className="space-y-4">
        <div>
          <label className="text-sm font-medium text-muted-foreground">Nouveau Mot de Passe</label>
          <GlassInputWrapper>
            <div className="relative">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Entrez votre nouveau mot de passe"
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
          <label className="text-sm font-medium text-muted-foreground">Confirmez le Nouveau Mot de Passe</label>
          <GlassInputWrapper>
            <div className="relative">
              <input
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirmez votre nouveau mot de passe"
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
          <p className="font-medium mb-1">Conditions de mot de passe:</p>
          <ul className="space-y-1">
            <li>• Au moins 6 caractères</li>
            <li>• Doit être unique et non facilement devinable</li>
            <li>• Considérez l'utilisation d'une combinaison de lettres, de nombres et de symboles</li>
          </ul>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isLoading && <Loader className="h-4 w-4 animate-spin" />}
          {isLoading ? 'Mise à jour en cours...' : 'Mettre à jour le Mot de Passe'}
        </button>
      </form>

      <div className="text-center">
        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à la connexion
        </Link>
      </div>
    </div>
  );
}