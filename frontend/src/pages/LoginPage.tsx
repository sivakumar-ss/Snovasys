import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'

import { PasswordInput } from '@/components/PasswordInput'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/PageLoader'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { ApiClientError, getErrorMessage } from '@/utils/api-error'

interface LocationState {
  from?: string
}

export function LoginPage() {
  useDocumentTitle('Sign in')
  const { login, status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LocationState | null
  const redirectTo = state?.from && state.from.startsWith('/') ? state.from : '/account'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') {
    return <PageLoader label="Restoring your session" />
  }

  if (status === 'authenticated') {
    return <Navigate to={redirectTo} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const errors: Record<string, string> = {}
    if (!email.trim()) errors.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Enter a valid email address.'
    if (!password) errors.password = 'Enter your password.'

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'VALIDATION_FAILED') {
        setFieldErrors(
          error.details.reduce<Record<string, string>>((fields, detail) => {
            fields[detail.field] = detail.message
            return fields
          }, {}),
        )
      } else {
        setFormError(getErrorMessage(error, 'Sign in failed. Please try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow text-flame-600">Welcome back</p>
      <h1 className="mt-3 text-balance text-4xl font-extrabold tracking-[-0.055em] text-ink-950">
        Sign in and pick up where you left <em className="font-display font-normal italic text-flame-600">off.</em>
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-500">
        Use the email and password from your SeatLock account.
      </p>

      {formError ? (
        <Alert variant="error" className="mt-6">
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          autoFocus
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />

        <Button type="submit" size="lg" className="w-full" isLoading={submitting}>
          Sign in
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-center gap-1.5 text-[0.6875rem] font-semibold text-ink-400">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        JWT session scoped to this browser tab
      </div>

      <p className="mt-8 text-center text-sm text-ink-500">
        New to SeatLock?{' '}
        <Link to="/register" className="font-extrabold text-ink-950 underline decoration-flame-400 decoration-2 underline-offset-4 hover:text-flame-700">
          Create an account
        </Link>
      </p>
    </div>
  )
}
