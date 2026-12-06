import { BATCH_CAPACITY_MAX, BATCH_NAME_OPTIONS } from "../../services/batchService";

const field =
  "w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--ann-pink)]";

// "2026-09-05" -> "Saturday". Read as a calendar date, not a moment in time,
// so the timezone can't shift it to the neighbouring day.
const weekdayOf = (isoDate) => {
  const [year, month, day] = String(isoDate || "").split("-").map(Number);

  if (!year || !month || !day) return "";

  return new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "long" });
};

// The details of one batch. `form` holds the strings and `onChange(nextForm)`
// receives the whole updated form. The class day is not typed: it follows the
// start date, so picking a date fills in the weekday. Shared by the Create
// Cohort form, the cohort page and the Batches page's own dialog so a batch
// always asks for the same things.
export default function BatchFormFields({ form, onChange }) {
  const handle = (event) => {
    const { name, value } = event.target;
    const next = { ...form, [name]: value };

    if (name === "start_date") next.session_days = weekdayOf(value);

    onChange(next);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label className="block text-sm font-semibold text-gray-700 mb-1">Batch name</label>
        <select name="name" value={form.name} onChange={handle} className={field}>
          <option value="">Select Morning or Evening</option>
          {BATCH_NAME_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
          {/* A batch saved earlier with another name keeps showing it. */}
          {form.name && !BATCH_NAME_OPTIONS.includes(form.name) && (
            <option value={form.name}>{form.name}</option>
          )}
        </select>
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
        <label className="block text-sm font-semibold text-gray-700 mb-1">Class day</label>
        <input
          name="session_days"
          value={form.session_days}
          readOnly
          tabIndex={-1}
          placeholder="Filled in from the start date"
          className={`${field} bg-gray-50 text-gray-600`}
        />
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
