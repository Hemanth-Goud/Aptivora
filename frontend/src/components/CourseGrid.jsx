import { ArrowRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Empty } from './ui'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/** Course cards for instructors and students. base is '/instructor' or '/student'. */
export default function CourseGrid({ courses, base, emptyMessage }) {
  if (!courses.length) return <Empty icon={BookOpen} title="No courses found" message={emptyMessage} />
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {courses.map((course) => (
        <Link key={course.id} to={`${base}/courses/${course.id}`} className="group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-6 shadow-card transition duration-200 hover:border-brand-200 hover:shadow-lift">
          <span className="flex gap-2"><Badge tone="indigo">{course.code}</Badge>{!course.is_active && <Badge>Inactive</Badge>}</span>
          <h2 className="mt-4 text-lg font-bold">{course.title}</h2>
          <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-500">{course.description}</p>
          <p className="mt-5 text-sm text-slate-600">
            {base === '/student' ? `Taught by ${course.instructor_name ?? 'an instructor to be announced'}` : plural(course.student_count, 'student')}
          </p>
          <p className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            {plural(course.topic_count, 'topic')}, {plural(course.material_count, 'material')}
            <ArrowRight className="size-4 text-brand-600 transition group-hover:translate-x-1" aria-hidden="true" />
          </p>
        </Link>
      ))}
    </div>
  )
}
