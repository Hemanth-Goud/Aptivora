import { useEffect, useRef, useState } from 'react'

/**
 * Counts down to a moment (in milliseconds) and calls onFinish once.
 * It compares with the clock each time instead of subtracting 1, so a slow or
 * hidden browser tab still shows the right time.
 */
export function useCountdown(deadline, onFinish) {
  const secondsLeft = () => Math.max(0, (deadline - Date.now()) / 1000)
  const [seconds, setSeconds] = useState(secondsLeft)
  const finish = useRef(onFinish)
  finish.current = onFinish

  useEffect(() => {
    let timer
    const tick = () => {
      const left = secondsLeft()
      setSeconds(left)
      if (left <= 0) {
        clearInterval(timer)
        finish.current()
      }
    }
    timer = setInterval(tick, 500)
    return () => clearInterval(timer)
  }, [deadline])

  return seconds
}
