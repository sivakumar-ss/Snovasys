import { Component, type ErrorInfo, type ReactNode } from 'react'

import { buttonClasses } from '@/components/ui/Button'
import { Logo } from '@/components/Logo'

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled UI error', error, errorInfo)
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream-50 px-6 text-center">
        <Logo />
        <p className="mt-10 text-xs font-extrabold uppercase tracking-[0.18em] text-flame-600">Unexpected error</p>
        <h1 className="mt-3 max-w-xl text-balance text-4xl font-extrabold tracking-[-0.04em] text-ink-950">
          This page hit a wrong note.
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-500">
          Refresh the page to get back to browsing. If it keeps happening, the API may be unavailable.
        </p>
        <a href="/" className={buttonClasses({ className: 'mt-8' })}>
          Back to SeatLock
        </a>
      </div>
    )
  }
}
