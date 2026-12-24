"use client";
import { useEffect, useState } from "react";

export function Field({ label, value, onCommit, type = "text", multi = false }) {
  const [draft, setDraft] = useState(String(value ?? ""));
  useEffect(() => setDraft(String(value ?? "")), [value]);
  function commit() {
    if (draft === String(value ?? "")) return;
    const result = type === "number" ? (draft.trim() ? Number(draft) : NaN) : draft;
    if (!onCommit(result)) setDraft(String(value ?? ""));
  }
  const attrs = {
    value: draft,
    onChange: (e) => setDraft(e.target.value),
    onBlur: commit,
    onKeyDown: (e) => {
      if (e.key === "Enter" && !multi) e.currentTarget.blur();
    },
  };
  return (
    <label className="ms-field">
      <span>{label}</span>
      {multi ? (
        <textarea rows={3} {...attrs} />
      ) : (
        <input type={type} step={type === "number" ? "any" : undefined} {...attrs} />
      )}
    </label>
  );
}
