import BatchFormFields from "./BatchFormFields";
import { BLANK_BATCH_FORM } from "../../services/batchService";

// A list of batches being filled in (the Create Cohort form). `rows` is an
// array of batch forms; `onChange(nextRows)` receives the whole new array.
export default function BatchRowsEditor({ rows, onChange }) {
  const update = (index, name, value) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [name]: value } : row)));

  const remove = (index) => onChange(rows.filter((_, i) => i !== index));

  return (
    <div className="space-y-4">
      {rows.map((row, index) => (
        <div key={index} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-bold text-[var(--ann-purple)]">Batch {index + 1}</p>
            {rows.length > 1 && (
              <button
                type="button"
                onClick={() => remove(index)}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Remove
              </button>
            )}
          </div>

          <BatchFormFields form={row} onChange={(name, value) => update(index, name, value)} />
        </div>
      ))}

      <button
        type="button"
        onClick={() => onChange([...rows, { ...BLANK_BATCH_FORM }])}
        className="rounded-xl border border-dashed border-[var(--ann-pink)] px-5 py-3 text-sm font-semibold text-[var(--ann-pink)] hover:bg-pink-50"
      >
        + Add another batch
      </button>
    </div>
  );
}
