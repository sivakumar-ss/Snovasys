import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import { PasswordInput } from '@/components/PasswordInput'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/PageLoader'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { ApiClientError, getErrorMessage, getFieldErrors } from '@/utils/api-error'

export function RegisterPage() {
  useDocumentTitle('Create account')
  const { register, status } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') {
    return <PageLoader label="Preparing your account" />
  }

  if (status === 'authenticated') {
    return <Navigate to="/account" replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const errors: Record<string, string> = {}
    if (!name.trim()) errors.name = 'Name is required.'
    if (!email.trim()) errors.email = 'Email is required.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Enter a valid email address.'
    if (password.length < 8) errors.password = 'Use at least 8 characters.'
    else if (password.length > 72) errors.password = 'Use 72 characters or fewer.'
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Include at least one letter and one number.'
    }
    if (!confirmPassword) errors.confirmPassword = 'Confirm your password.'
    else if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.'

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      })
      navigate('/account', { replace: true })
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'EMAIL_ALREADY_EXISTS') {
        setFieldErrors({ email: error.message })
      } else if (error instanceof ApiClientError && error.code === 'VALIDATION_FAILED') {
        setFieldErrors(getFieldErrors(error))
        setFormError('Please fix the highlighted fields.')
      } else {
        setFormError(getErrorMessage(error, 'Account creation failed. Please try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow text-flame-600">Join the list</p>
      <h1 className="mt-3 text-balance text-4xl font-extrabold tracking-[-0.055em] text-ink-950">
        Make the next great night <em className="font-display font-normal italic text-flame-600">yours.</em>
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-500">
        Create your account to browse live inventory and be ready when reservations open.
      </p>

      {formError ? (
        <Alert variant="error" className="mt-6">
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <Input
          label="Name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fieldErrors.name}
          autoFocus
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          placeholder="8+ characters, letter and number"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          hint="At least 8 characters, including one letter and one number."
        />
        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={fieldErrors.confirmPassword}
        />

        <Button type="submit" size="lg" className="w-full" isLoading={submitting}>
          Create my account
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>

      <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-[0.6875rem] leading-relaxed text-ink-400">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Passwords are hashed with BCrypt. Sessions use signed JWTs and this preview never charges a card.
      </p>

      <p className="mt-7 text-center text-sm text-ink-500">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-extrabold text-ink-950 underline decoration-flame-400 decoration-2 underline-offset-4 hover:text-flame-700"
        >
          Sign in
        </Link>
      </p>
    </div>
  )
}
