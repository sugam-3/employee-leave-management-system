import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../utils/errors'

/**
 * Runs fetcher(params) whenever params change (or reload() is called).
 * Returns { data, loading, error, reload }.
 *
 * `data` keeps showing the previous result while the next one loads, so tables
 * do not flash empty. `params` must contain only simple values (strings, numbers).
 */
export default function useApiQuery(fetcher, params = {}) {
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState({ key: null, data: null, error: null })

  const paramsKey = JSON.stringify(params)
  const requestKey = `${reloadKey}:${paramsKey}`

  useEffect(() => {
    let cancelled = false
    fetcher(JSON.parse(paramsKey))
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, data, error: null })
      })
      .catch((error) => {
        if (!cancelled) {
          setResult((previous) => ({ key: requestKey, data: previous.data, error: getErrorMessage(error) }))
        }
      })
    return () => {
      cancelled = true // ignore answers to requests we no longer care about
    }
  }, [fetcher, paramsKey, requestKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  // "Loading" = the newest result does not belong to the current request yet
  const settled = result.key === requestKey
  return { data: result.data, loading: !settled, error: settled ? result.error : null, reload }
}