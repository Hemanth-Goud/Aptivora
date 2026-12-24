import { ArrowRight, BarChart3, BookOpen, Check, ClipboardCheck, Lightbulb, Sparkles, Timer } from 'lucide-react'
import { useEffect } from 'react'
import dashboardImage from '../../assets/student-dashboard.png'
import analyticsImage from '../../assets/instructor-dashboard.png'
import Logo from '../../components/Logo'
import { Button } from '../../components/ui'
import { homeFor, useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'

const LINKS = [['Features', '#features'], ['How it works', '#how'], ['AI questions', '#ai'], ['Analytics', '#analytics']]

const FEATURES = [
  [Sparkles, 'AI question generator', 'Create multiple-choice questions from a topic, a difficulty level or your own study material.'],
  [Timer, 'Reliable online exams', 'The timer keeps running through a page refresh, and every answer is saved as it is chosen.'],
  [ClipboardCheck, 'Automatic grading', 'Scores are calculated on the server the moment an assessment is submitted.'],
  [BarChart3, 'Topic-wise analytics', 'See which topics are strong and which need work, for one student or a whole course.'],
  [Lightbulb, 'Personal recommendations', 'A topic score below 50% leads to clear advice and the right study material.'],
  [BookOpen, 'Organised materials', 'Notes, links and files are grouped by topic and easy to search.'],
]

const STEPS = [
  ['Set up the course', 'An admin creates the course, assigns an instructor and enrolls students.'],
  ['Teach and test', 'The instructor shares materials, reviews AI questions and publishes an assessment.'],
  ['Learn from the result', 'Students see their topic scores and get advice on what to study next.'],
]

const AI_FLOW = [
  ['Generate', 'Choose a course, topic, difficulty and number of questions.'],
  ['Review', 'Every question arrives as a draft with its answer and explanation.'],
  ['Edit', 'Change the wording, options or correct answer if needed.'],
  ['Approve', 'Only approved questions can be added to an assessment.'],
  ['Publish', 'Students see the questions only after the instructor publishes.'],
]

const BENEFITS = [
  ['For students', ['Know exactly what to revise next', 'Keep all course material in one place', 'Follow your progress over time', 'Learn from an explanation for every answer']],
  ['For instructors', ['Prepare question papers faster', 'Stay in control of every AI question', 'Spot struggling students and topics early', 'Export results for your records']],
]

function Screenshot({ src, alt }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift">
        <img src={src} alt={alt} width="1280" height="800" className="block h-auto w-full" />
      </div>
      <figcaption className="mt-3 text-center text-xs text-slate-500">A real Aptivora screen, shown with fictional demo data</figcaption>
    </figure>
  )
}

const Heading = ({ title, children }) => (
  <div className="mb-12 max-w-2xl">
    <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
    <p className="mt-4 text-lg text-slate-600">{children}</p>
  </div>
)

export default function Landing() {
  const { user } = useAuth()
  // Wake the free server while the visitor reads, so that logging in feels fast.
  useEffect(() => {
    api.get('/health').catch(() => {})
  }, [])

  return (
    <div className="bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-5">
          <a href="#top" aria-label="Aptivora home"><Logo /></a>
          <nav className="hidden gap-8 text-sm font-semibold text-slate-600 md:flex" aria-label="Main">
            {LINKS.map(([text, href]) => <a key={href} href={href} className="transition hover:text-brand-700">{text}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button size="sm" to={homeFor(user)}>My dashboard</Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" to="/login">Log in</Button>
                <Button size="sm" to="/register">Get started</Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        <section className="bg-linear-to-b from-brand-50 to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1fr_1.15fr] lg:pt-24">
            <div>
              <h1 className="text-5xl leading-[1.05] font-extrabold sm:text-6xl">Transform the Way You Learn.</h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
                Aptivora combines intelligent assessments, personalized recommendations and powerful analytics to make learning more effective.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button size="lg" to={user ? homeFor(user) : '/register'}>Get started <ArrowRight className="size-5" aria-hidden="true" /></Button>
                <Button size="lg" variant="secondary" to={user ? homeFor(user) : '/login'}>Log in</Button>
              </div>
            </div>
            <Screenshot src={dashboardImage} alt="Student dashboard with average score, progress chart and learning recommendations" />
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <Heading title="Everything a course needs">From the first lesson to the final result, in one place.</Heading>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="rounded-2xl border border-slate-200/80 p-6 transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
                <Icon className="size-7 text-brand-600" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="scroll-mt-20 bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <Heading title="How Aptivora works">Three roles work together, and each one has its own dashboard.</Heading>
            <ol className="grid gap-8 md:grid-cols-3">
              {STEPS.map(([title, text], index) => (
                <li key={title} className="border-t-2 border-brand-600 pt-5">
                  <span className="text-sm font-bold text-brand-700">Step {index + 1}</span>
                  <h3 className="mt-1 text-xl font-bold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="ai" className="scroll-mt-20 bg-navy-900 text-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold text-white! sm:text-4xl">AI writes the first draft. The instructor decides.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-brand-100">
                Each generated question is checked for four different options, one correct answer and an explanation. Nothing reaches a student without an instructor’s approval.
              </p>
              <p className="mt-5 max-w-lg text-brand-200">
                If live AI is unavailable, Aptivora offers pre-written demo questions and labels them clearly.
              </p>
            </div>
            <ol className="space-y-5">
              {AI_FLOW.map(([title, text], index) => (
                <li key={title} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold">{index + 1}</span>
                  <div>
                    <h3 className="font-bold text-white!">{title}</h3>
                    <p className="text-brand-100">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="analytics" className="mx-auto grid max-w-6xl scroll-mt-20 items-center gap-12 px-5 py-20 lg:grid-cols-[1.15fr_1fr]">
          <Screenshot src={analyticsImage} alt="Instructor dashboard with course averages and topic performance charts" />
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">See what the scores are telling you</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              Follow score trends, compare courses and find the topics that need another lesson. Every number is calculated from saved results.
            </p>
          </div>
        </section>

        <section className="bg-surface">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 py-20 md:grid-cols-2">
            {BENEFITS.map(([title, points]) => (
              <div key={title} className="rounded-2xl bg-white p-8 shadow-card">
                <h2 className="text-2xl font-extrabold">{title}</h2>
                <ul className="mt-5 space-y-3.5">
                  {points.map((point) => (
                    <li key={point} className="flex gap-3 text-slate-700">
                      <Check className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />{point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10">
          <div>
            <Logo />
            <p className="mt-3 text-sm text-slate-500">Learn Smarter. Perform Better. Grow Further.</p>
          </div>
          <nav className="flex flex-wrap gap-x-7 gap-y-2 text-sm font-semibold text-slate-600" aria-label="Footer">
            {LINKS.map(([text, href]) => <a key={href} href={href} className="hover:text-brand-700">{text}</a>)}
          </nav>
          <p className="w-full border-t border-slate-100 pt-6 text-sm text-slate-500">Built for the DIGIT IT technical assignment, December 2026.</p>
        </div>
      </footer>
    </div>
  )
}
