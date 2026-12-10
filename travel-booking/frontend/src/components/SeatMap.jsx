const colors = {
  Available: 'border-blue-300 bg-blue-50 text-blue-900',
  Booked: 'border-slate-300 bg-slate-200 text-slate-600',
  Selected: 'border-blue-800 bg-blue-800 text-white'
}

export default function SeatMap({ inventory, selected, toggle, disabled }) {
  const booked = new Set(inventory.bookedSeats)
  return <fieldset className="space-y-3">
    <legend className="font-semibold">Choose up to six seats</legend>
    <div className="flex flex-wrap gap-2 text-xs">
      {Object.entries(colors).map(([label, style]) =>
        <span key={label} className={'rounded border px-2 py-1 ' + style}>{label}</span>)}
    </div>
    <div className="w-fit rounded-xl border border-slate-300 bg-white p-3">
      <p className="mb-3 text-right text-xs font-medium text-slate-600">Driver</p>
      <div className="grid grid-cols-[repeat(2,2.5rem)_1rem_repeat(2,2.5rem)] gap-1.5">
        {Array.from({ length: inventory.totalSeats }, (_, index) => {
          const number = index + 1
          const picked = selected.includes(number)
          const state = booked.has(number) ? 'Booked' : picked ? 'Selected' : 'Available'
          return <button type="button" key={number} aria-label={'Seat ' + number + ', ' + state}
            aria-pressed={picked} onClick={() => toggle(number)}
            disabled={disabled || state === 'Booked' || (!picked && selected.length >= 6)}
            className={'h-9 rounded-t-lg rounded-b border text-sm font-semibold disabled:opacity-100 ' +
              (index % 4 === 2 ? 'col-start-4 ' : '') + colors[state]}>
            {number}
          </button>
        })}
      </div>
    </div>
  </fieldset>
}
