import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/utils/cn'

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  hint?: string
  error?: string
  leftIcon?: ReactNode
  rightElement?: ReactNode
  containerClassName?: string
  labelAction?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    hint,
    error,
    leftIcon,
    rightElement,
    className,
    containerClassName,
    labelAction,
    'aria-describedby': ariaDescribedby,
    ...props
  },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [ariaDescribedby, hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label || labelAction ? (
        <div className="flex items-center justify-between gap-3">
          {label ? (
            <label htmlFor={inputId} className="text-[0.8125rem] font-bold text-ink-800">
              {label}
            </label>
          ) : (
            <span />
          )}
          {labelAction}
        </div>
      ) : null}

      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-400">
            {leftIcon}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-11 w-full rounded-xl border bg-white px-3.5 text-sm font-medium text-ink-950 shadow-[0_1px_2px_rgb(19_20_15_/_0.03)] transition placeholder:font-normal placeholder:text-ink-400',
            'border-ink-200 hover:border-ink-300 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-ink-950/5',
            'disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500',
            leftIcon && 'pl-10',
            rightElement && 'pr-11',
            error && 'border-red-400 focus:border-red-500 focus:ring-red-500/10',
            className,
          )}
          {...props}
        />
        {rightElement ? <span className="absolute inset-y-0 right-2 flex items-center">{rightElement}</span> : null}
      </div>

      {error ? (
        <p id={errorId} className="text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
})
