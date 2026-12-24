import { useEffect, useState } from 'react'
import { api } from '../services/api'

/** Every topic in the instructor's courses, for drop-down lists. */
export function useMyTopics() {
  const [state, setState] = useState({ courses: [], topics: [], loading: true })
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const { data: courses } = await api.get('/instructor/courses')
        const details = await Promise.all(courses.map((course) => api.get(`/instructor/courses/${course.id}`)))
        const topics = details.flatMap(({ data }) => data.topics.map((topic) => ({ ...topic, course_id: data.id, course_title: data.title })))
        if (active) setState({ courses, topics, loading: false })
      } catch {
        if (active) setState({ courses: [], topics: [], loading: false })
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])
  return state
}
