"use client"
import { Button } from '@/components/ui/button'
import React from 'react'
import { sendPasswordResetForAllUsers } from '../_actions'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'

function ResetPasswordButton() {
    return (
        <>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Utilisateurs</h1>
                    <p className="text-muted-foreground">
                        Gérez les utilisateurs et les permissions de votre organisation
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                            const result = await sendPasswordResetForAllUsers()
                            if (result?.success) {
                                toast.success(result.data?.message || "Emails de réinitialisation envoyés")
                            } else {
                                toast.error(result?.error || "Erreur lors de l'envoi des emails")
                            }
                        }}
                        className="flex items-center gap-2"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Réinitialiser tous les mots de passe
                    </Button>
                </div>
            </div>
        </>
    )
}

export default ResetPasswordButton