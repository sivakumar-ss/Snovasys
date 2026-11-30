import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { eventService } from '@/services/event-service'
import { ApiClientError, getErrorMessage, getFieldErrors } from '@/utils/api-error'

export function CreateEventPage() {
  useDocumentTitle('Create event')
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [venue, setVenue] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [capacity, setCapacity] = useState('100')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    const errors: Record<string, string> = {}
    if (!name.trim()) errors.name = 'Name is required.'
    if (!venue.trim()) errors.venue = 'Venue is required.'
    if (!eventDate) errors.eventDate = 'Date is required.'
    const cap = Number(capacity)
    if (!Number.isInteger(cap) || cap < 1) errors.capacity = 'Capacity must be a positive integer.'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const created = await eventService.create({
        name: name.trim(),
        description: description.trim() || undefined,
        venue: venue.trim(),
        eventDate: new Date(eventDate).toISOString(),
        capacity: cap,
      })
      navigate(`/events/${created.id}`, { replace: true })
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'VALIDATION_FAILED') {
        setFieldErrors(getFieldErrors(error))
      } else {
        setFormError(getErrorMessage(error, 'Could not create the event.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="shell max-w-2xl py-10">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 transition hover:text-ink-950">
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to events
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Create an event</h1>
      <p className="mt-2 text-sm text-ink-500">Organizers and admins can publish events with a seat capacity.</p>

      {formError ? <Alert variant="error" className="mt-6">{formError}</Alert> : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors.name} autoFocus />
        <Input label="Venue" value={venue} onChange={(e) => setVenue(e.target.value)} error={fieldErrors.venue} />
        <Input
          label="Date and time"
          type="datetime-local"
          value={eventDate}
          onChange={(e) => setEventDate(e.target.value)}
          error={fieldErrors.eventDate}
        />
        <Input
          label="Capacity"
          type="number"
          min={1}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          error={fieldErrors.capacity}
          hint="Total seats available for this event."
        />
        <div>
          <label className="text-[0.8125rem] font-bold text-ink-800">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-3 text-sm font-medium text-ink-950 focus:border-ink-900 focus:outline-none focus:ring-4 focus:ring-ink-950/5"
            placeholder="Tell attendees what to expect."
          />
        </div>
        <Button type="submit" size="lg" className="w-full" isLoading={submitting}>
          Publish event
        </Button>
      </form>
    </div>
  )
}
