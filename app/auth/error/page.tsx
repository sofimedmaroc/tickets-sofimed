import Link from 'next/link'

export default function AuthErrorPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-2xl font-bold text-foreground">Authentication Error</h1>
        <p className="mt-4 text-muted-foreground">
          Sorry, there was an error with your authentication. This could be due to:
        </p>
        <ul className="mt-4 text-left text-sm text-muted-foreground">
          <li>• Expired or invalid confirmation link</li>
          <li>• Network connectivity issues</li>
          <li>• Account already verified</li>
        </ul>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/auth/login"
            className="rounded-lg bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90"
          >
            Back to Login
          </Link>
          <Link
            href="/auth/login?action=resend"
            className="text-sm text-primary hover:underline"
          >
            Resend confirmation email
          </Link>
        </div>
      </div>
    </div>
  )
}