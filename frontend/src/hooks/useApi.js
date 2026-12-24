import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '../services/api'

/**
 * Load data for a page: const { data, loading, error, reload } = useApi('/student/courses', { q })
 * It loads again whenever the path or the parameters change.
 */
export function useApi(path, params) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: '' })
  const [version, setVersion] = useState(0)
  const key = JSON.stringify(params ?? {})

  useEffect(() => {
    if (!path) return undefined
    const controller = new AbortController()
    setState((old) => ({ ...old, loading: true, error: '' }))
    // Empty filters are left out of the address.
    const query = Object.fromEntries(Object.entries(JSON.parse(key)).filter(([, value]) => value !== '' && value !== null))
    api
      .get(path, { params: query, signal: controller.signal })
      .then(({ data }) => setState({ data, loading: false, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ data: null, loading: false, error: errorMessage(error) })
      })
    return () => controller.abort() // ignore an old reply if the user has moved on
  }, [path, key, version])

  const reload = useCallback(() => setVersion((number) => number + 1), [])
  const setData = useCallback((data) => setState({ data, loading: false, error: '' }), [])
  return { ...state, reload, setData }
}
