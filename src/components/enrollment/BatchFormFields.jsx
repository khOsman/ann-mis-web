import { BATCH_CAPACITY_MAX, BATCH_NAME_MAX } from "../../services/batchService";

const field =
  "w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--ann-pink)]";

// The details of one batch. `form` holds the strings, `onChange(name, value)`
// reports an edit. Shared by the Create Cohort form, the cohort page and the
// Batches page's own dialog so a batch always asks for the same things.
export default function BatchFormFields({ form, onChange }) {
  const handle = (event) => onChange(event.target.name, event.target.value);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label className="block text-sm font-semibold text-gray-700 mb-1">Batch name</label>
        <input name="name" value={form.name} onChange={handle} maxLength={BATCH_NAME_MAX} placeholder="Batch A" className={field} />
      </div>
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">Start date</label>
        <input type="date" name="start_date" value={form.start_date} onChange={handle} className={field} />
      </div>
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">Capacity (seats)</label>
        <input type="number" min="1" max={BATCH_CAPACITY_MAX} name="capacity" value={form.capacity} onChange={handle} className={field} />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-sm font-semibold text-gray-700 mb-1">Class days</label>
        <input name="session_days" value={form.session_days} onChange={handle} placeholder="Saturday and Monday" className={field} />
      </div>
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">Start time</label>
        <input type="time" name="start_time" value={form.start_time} onChange={handle} className={field} />
      </div>
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1">End time</label>
        <input type="time" name="end_time" value={form.end_time} onChange={handle} className={field} />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-sm font-semibold text-gray-700 mb-1">Venue or online link</label>
        <input name="venue" value={form.venue} onChange={handle} placeholder="Room 4, BRAC Centre, or a Meet link" className={field} />
      </div>
    </div>
  );
}
