import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import api from './services/api'

export default function App() {
  const [state, setState] = useState({ loading: true, data: null, error: null })

  useEffect(() => {
    api
      .get('/health/')
      .then((res) => setState({ loading: false, data: res.data, error: null }))
      .catch((err) =>
        setState({
          loading: false,
          data: null,
          error: err.message || 'Could not reach the backend',
        }),
      )
  }, [])

  const ok = state.data?.database === 'connected'

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-md">
        <h1 className="text-2xl font-bold text-slate-900">ELMS</h1>
        <p className="mb-6 text-sm text-slate-500">
          Employee Leave Management System: Phase 1 connection test
        </p>

        {state.loading && (
          <div className="flex items-center gap-2 text-slate-600">
            <Loader2 className="animate-spin" size={20} /> Checking backend...
          </div>
        )}

        {!state.loading && ok && (
          <div className="flex items-center gap-2 text-green-600">
            <CheckCircle2 size={20} /> Frontend, backend and database are connected.
          </div>
        )}

        {!state.loading && !ok && (
          <div className="flex items-center gap-2 text-red-600">
            <XCircle size={20} />
            {state.error || 'Backend reached, but the database is unavailable.'}
          </div>
        )}
      </div>
    </div>
  )
}