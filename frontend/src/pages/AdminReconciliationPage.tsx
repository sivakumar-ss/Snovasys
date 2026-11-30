import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { PageLoader } from '@/components/ui/PageLoader'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { ApiResponse } from '@/types/api'
import { getErrorMessage } from '@/utils/api-error'

interface ReconciliationReport {
  eventId: string
  eventName: string
  capacity: number
  activeHolds: number
  confirmedBookings: number
  available: number
  mismatch: boolean
}

export function AdminReconciliationPage() {
  useDocumentTitle('Reconciliation audit')
  const query = useQuery({
    queryKey: ['admin', 'reconciliation'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<ReconciliationReport[]>>('/admin/reconciliation')
      return data.data
    },
  })

  if (query.isLoading) return <PageLoader label="Running audit" />

  const reports = query.data ?? []
  const mismatches = reports.filter((r) => r.mismatch).length

  return (
    <div className="px-2 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-ink-950">Reconciliation audit</h1>
          <p className="mt-2 text-sm text-ink-500">Inventory integrity check across all events.</p>
        </div>
        <Link to="/admin" className="text-xs font-bold text-flame-700">Back to dashboard</Link>
      </div>

      <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-4 text-sm">
        {mismatches === 0 ? (
          <span className="font-bold text-sage-700">All events reconcile. No mismatches.</span>
        ) : (
          <span className="font-bold text-red-600">{mismatches} mismatch(es) detected.</span>
        )}
      </div>

      {query.isError ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
          {getErrorMessage(query.error)}
        </div>
      ) : null}

      <div className="mt-8 overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink-100 bg-cream-50/60 text-[0.6875rem] font-extrabold uppercase tracking-wider text-ink-500">
            <tr>
              <th className="px-5 py-3">Event</th>
              <th className="px-5 py-3">Capacity</th>
              <th className="px-5 py-3">Active holds</th>
              <th className="px-5 py-3">Confirmed</th>
              <th className="px-5 py-3">Available</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {reports.map((r) => (
              <tr key={r.eventId}>
                <td className="px-5 py-4">
                  <p className="font-extrabold text-ink-950">{r.eventName}</p>
                </td>
                <td className="px-5 py-4 font-bold text-ink-700">{r.capacity.toLocaleString()}</td>
                <td className="px-5 py-4 font-bold text-ink-700">{r.activeHolds.toLocaleString()}</td>
                <td className="px-5 py-4 font-bold text-ink-700">{r.confirmedBookings.toLocaleString()}</td>
                <td className="px-5 py-4 font-bold text-ink-700">{r.available.toLocaleString()}</td>
                <td className="px-5 py-4">
                  <Badge variant={r.mismatch ? 'accent' : 'success'} dot>
                    {r.mismatch ? 'Mismatch' : 'OK'}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
