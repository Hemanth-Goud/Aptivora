/** The three charts used across the app. All of them receive data from the API. */
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { percent } from '../services/format'
import { Empty } from './ui'

const INDIGO = '#4f46e5'
const WEAK = '#d97706'
const AXIS = { fontSize: 12, fill: '#64748b' }
const PERCENT_AXIS = { domain: [0, 100], ticks: [0, 25, 50, 75, 100], tickFormatter: (value) => `${value}%`, tick: AXIS, axisLine: false, tickLine: false }

function TooltipBox({ active, payload, describe }) {
  if (!active || !payload?.length) return null
  const [title, value, note] = describe(payload[0].payload)
  return (
    <div className="max-w-60 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-lift">
      <p className="text-slate-500">{title}</p>
      <p className="font-bold text-navy-900">{value}</p>
      <p className="text-xs text-slate-500">{note}</p>
    </div>
  )
}

/** The same numbers as text, for people who use a screen reader. */
function HiddenTable({ caption, rows }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>{rows.map(([name, value], index) => <tr key={index}><th scope="row">{name}</th><td>{value}</td></tr>)}</tbody>
    </table>
  )
}

const NoData = () => <Empty title="No results yet" message="This chart fills in after the first assessment is graded." />
const results = (count) => `${count} result${count === 1 ? '' : 's'}`

/** Line chart: how scores change over time. points: [{ label, average, note }] */
export function TrendChart({ points }) {
  if (!points.length) return <NoData />
  return (
    <>
      <div className="h-64" aria-hidden="true">
        <ResponsiveContainer>
          <LineChart data={points.map((point, index) => ({ ...point, index }))} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e8ebf3" />
            <XAxis dataKey="index" tickFormatter={(index) => points[index]?.label ?? ''} tick={AXIS} axisLine={false} tickLine={false} tickMargin={10} minTickGap={24} padding={{ left: 12, right: 12 }} />
            <YAxis {...PERCENT_AXIS} />
            <Tooltip cursor={{ stroke: '#c7cbfe' }} content={<TooltipBox describe={(point) => [point.label, percent(point.average), point.note ?? results(point.result_count)]} />} />
            <Line type="linear" dataKey="average" stroke={INDIGO} strokeWidth={2} dot={{ r: 4, fill: INDIGO, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <HiddenTable caption="Score trend" rows={points.map((point) => [point.label, percent(point.average)])} />
    </>
  )
}

/** Horizontal bars. Bars below 50% change colour because that is the recommendation rule. */
function PercentBars({ rows, caption, markWeak }) {
  if (!rows.length) return <NoData />
  const hasWeak = markWeak && rows.some((row) => row.value < 50)
  return (
    <>
      <div style={{ height: rows.length * 46 + 34 }} aria-hidden="true">
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 44, left: 0, bottom: 0 }} barSize={16}>
            <CartesianGrid horizontal={false} stroke="#e8ebf3" />
            <XAxis type="number" {...PERCENT_AXIS} />
            <YAxis type="category" dataKey="name" width={138} tick={{ ...AXIS, fill: '#334155' }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: '#f6f7fb' }} content={<TooltipBox describe={(row) => [row.name, percent(row.value), row.note]} />} />
            {markWeak && <ReferenceLine x={50} stroke="#94a3b8" strokeDasharray="4 4" />}
            <Bar dataKey="value" radius={[0, 4, 4, 0]} minPointSize={2} isAnimationActive={false}>
              {rows.map((row) => <Cell key={row.id} fill={markWeak && row.value < 50 ? WEAK : INDIGO} />)}
              <LabelList dataKey="value" position="right" formatter={(value) => `${Math.round(value)}%`} style={{ fontSize: 12, fontWeight: 600, fill: '#334155' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {hasWeak && (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          <span className="size-2.5 rounded-xs" style={{ background: WEAK }} aria-hidden="true" /> Below 50%: needs revision
        </p>
      )}
      <HiddenTable caption={caption} rows={rows.map((row) => [row.name, percent(row.value)])} />
    </>
  )
}

export const TopicChart = ({ topics }) => (
  <PercentBars
    markWeak
    caption="Performance by topic"
    rows={topics.map((topic) => ({ id: topic.topic_id, name: topic.topic_name, value: topic.percentage, note: `${topic.course_title}: ${topic.correct} of ${topic.total} answers correct` }))}
  />
)

export const CourseChart = ({ courses }) => (
  <PercentBars
    caption="Average score by course"
    rows={courses.map((course) => ({ id: course.course_id, name: course.course_title, value: course.average, note: results(course.result_count) }))}
  />
)
