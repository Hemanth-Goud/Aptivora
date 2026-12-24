import { useEffect, useState } from 'react'

/** Keeps search and filter values. The search text waits 300 ms so we do not call the API on every key. */
export function useFilters(initial) {
  const [filters, setFilters] = useState(initial)
  const [params, setParams] = useState(initial)
  useEffect(() => {
    const timer = setTimeout(() => setParams(filters), 300)
    return () => clearTimeout(timer)
  }, [filters])
  const set = (name, value) => setFilters((old) => ({ ...old, [name]: value }))
  return { filters, params, set }
}
