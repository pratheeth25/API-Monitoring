export default function MonitorForm({ submit, busy }) {
  return <form className="card grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end" onSubmit={submit}>
    <label>Name<input name="name" placeholder="TravelBook health" maxLength={80} required /></label>
    <label>Endpoint URL<input name="url" placeholder="https://example.org/health" type="url" maxLength={2048} required /></label>
    <button className="button" disabled={busy}>{busy ? 'Adding…' : 'Add monitor'}</button>
  </form>
}
