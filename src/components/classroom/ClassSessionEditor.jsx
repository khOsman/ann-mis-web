import { useState } from "react";
import { useAlert } from "../../context/AlertContext";
import { MATERIAL_LIMIT, saveClassSession } from "../../services/classroomService";

const field =
  "w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--ann-pink)]";

const formFrom = (saved) => ({
  title: saved?.title || "",
  description: saved?.description || "",
  details: saved?.details || "",
  materials: (saved?.materials || []).map((item) => ({ label: item.label || "", url: item.url || "" })),
});

// One of a cohort's 10 sessions: topic, description, details and material
// links. The same content serves the Morning and the Evening batch.
export default function ClassSessionEditor({ cohortId, number, saved }) {
  const { showAlert } = useAlert();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => formFrom(saved));
  const [saving, setSaving] = useState(false);

  const set = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

  const setMaterial = (index, name, value) =>
    setForm((prev) => ({
      ...prev,
      materials: prev.materials.map((item, i) => (i === index ? { ...item, [name]: value } : item)),
    }));

  const handleSave = async () => {
    if (!form.title.trim()) {
      showAlert("warning", "Give the session a title (its topic).");
      return;
    }

    setSaving(true);

    try {
      await saveClassSession({ cohortId, number, session: form });
      showAlert("success", `Session ${number} saved.`);
    } catch (error) {
      showAlert("error", error.message || "Failed to save the session.");
    } finally {
      setSaving(false);
    }
  };

  const ready = Boolean(saved?.title);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ann-purple)] text-sm font-bold text-white">
            {number}
          </span>
          <span>
            <span className="block font-semibold text-[var(--ann-text-dark)]">
              {saved?.title || `Session ${number}`}
            </span>
            <span className="block text-xs text-gray-500">
              {ready
                ? `${(saved.materials || []).length} material link${(saved.materials || []).length === 1 ? "" : "s"}`
                : "Not written yet"}
            </span>
          </span>
        </span>

        <span className="flex items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              ready ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
            }`}
          >
            {ready ? "Ready" : "Empty"}
          </span>
          <span className="text-gray-400">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-gray-100 px-5 py-5">
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Topic (title)</label>
            <input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={120} className={field} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="A short summary participants read before class"
              className={field}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Details</label>
            <textarea
              value={form.details}
              onChange={(e) => set("details", e.target.value)}
              rows={5}
              maxLength={5000}
              placeholder="Agenda, what to prepare, homework..."
              className={field}
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-gray-700">Material links</p>

            <div className="space-y-3">
              {form.materials.map((item, index) => (
                <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <input
                    value={item.label}
                    onChange={(e) => setMaterial(index, "label", e.target.value)}
                    maxLength={100}
                    placeholder="Label (Slides)"
                    className={field}
                  />
                  <input
                    value={item.url}
                    onChange={(e) => setMaterial(index, "url", e.target.value)}
                    placeholder="https://..."
                    className={field}
                  />
                  <button
                    type="button"
                    onClick={() => set("materials", form.materials.filter((_, i) => i !== index))}
                    className="rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {form.materials.length < MATERIAL_LIMIT && (
              <button
                type="button"
                onClick={() => set("materials", [...form.materials, { label: "", url: "" }])}
                className="mt-3 rounded-xl border border-dashed border-[var(--ann-pink)] px-4 py-2 text-sm font-semibold text-[var(--ann-pink)] hover:bg-pink-50"
              >
                + Add a link
              </button>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-xl bg-[var(--ann-pink)] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save session"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
