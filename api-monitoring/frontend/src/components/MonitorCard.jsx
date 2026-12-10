import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })
const badge = {
  UP: 'bg-emerald-100 text-emerald-900',
  DOWN: 'bg-red-100 text-red-900',
  PENDING: 'bg-slate-100 text-slate-700'
}

export default function MonitorCard({ monitor, busy, check, remove }) {
  const { latest, history } = monitor
  const chart = [...history].reverse().map(log => ({
    time: clock.format(new Date(log.checkedAt)), ms: log.responseTime
  }))
  return <article className="card min-w-0 space-y-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2>{monitor.name}</h2>
      <span className={'rounded-full px-2 py-1 text-xs font-semibold ' + badge[monitor.status]}>{monitor.status}</span>
    </div>
    <p className="break-all text-sm text-slate-600">{monitor.url}</p>
    <dl className="grid grid-cols-3 gap-2 text-sm">
      <div><dt className="text-slate-600">HTTP status</dt><dd className="font-semibold">{latest?.statusCode ?? (latest ? 'No response' : 'N/A')}</dd></div>
      <div><dt className="text-slate-600">Response time</dt><dd className="font-semibold">{latest ? latest.responseTime + ' ms' : 'N/A'}</dd></div>
      <div><dt className="text-slate-600">Estimated uptime{monitor.retentionDays ? " (" + monitor.retentionDays + "d)" : ""}</dt><dd className="font-semibold">{monitor.uptime === null ? 'N/A' : monitor.uptime.toFixed(1) + '%'}</dd></div>
    </dl>
    <div className="flex flex-wrap gap-2">
      <button className="button" disabled={Boolean(busy)} onClick={() => check(monitor._id)}>{busy === 'check' ? 'Checking…' : 'Check now'}</button>
      <button className="secondary" disabled={Boolean(busy)} onClick={() => remove(monitor._id)}>{busy === 'delete' ? 'Deleting…' : 'Delete'}</button>
    </div>
    {chart.length > 0 ? <>
      <h3 className="text-sm font-semibold">Response time</h3>
      <div className="h-44 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chart} margin={{ right: 12, left: 2 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" minTickGap={24} tick={{ fontSize: 11 }} />
            <YAxis width={46} unit=" ms" tick={{ fontSize: 11 }} />
            <Tooltip formatter={value => [value + ' ms', 'Elapsed']} />
            <Line type="linear" dataKey="ms" stroke="#047857" isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Recent checks ({history.length})</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-slate-200"><tr><th scope="col">Time</th><th scope="col">HTTP</th><th scope="col">Elapsed</th></tr></thead>
            <tbody>{history.map(log => <tr key={log._id} className={log.ok ? '' : 'text-red-800'}>
              <td className="py-1">{new Date(log.checkedAt).toLocaleString()}</td>
              <td>{log.statusCode ?? 'No response'}</td><td>{log.responseTime} ms</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </> : <p className="text-sm text-slate-600">Waiting for the first check.</p>}
  </article>
}
