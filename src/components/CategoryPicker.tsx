"use client";

interface CategoryPickerProps {
  value: string;
  onChange: (val: string) => void;
  presets: readonly string[];
  label?: string;
  placeholder?: string;
}

export function CategoryPicker({
  value,
  onChange,
  presets,
  label = "Kategori (Seçin veya yazın)",
  placeholder = "Özel kategori yazın...",
}: CategoryPickerProps) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-[var(--muted)]">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const active = value.trim().toLocaleLowerCase("tr-TR") === preset.toLocaleLowerCase("tr-TR");
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs"
                  : "border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
      />
    </div>
  );
}
