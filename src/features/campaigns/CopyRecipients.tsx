import { useState } from "react";
export function CopyRecipients({
  label,
  addresses,
  onChange,
}: {
  label: "CC" | "BCC";
  addresses: string[];
  onChange: (addresses: string[]) => void;
}) {
  const [text, setText] = useState(() => addresses.join(", "));
  return (
    <label>
      {label}{" "}
      <span className="form-hint">
        {label === "CC" ? "Visible to recipients" : "Hidden from recipients"} ·
        Optional
      </span>
      <textarea
        rows={2}
        aria-label={`${label} email addresses`}
        placeholder="name@company.co.za, colleague@company.co.za"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          onChange(
            event.target.value
              .split(/[,;\n]+/)
              .map((value) => value.trim().toLowerCase())
              .filter(Boolean),
          );
        }}
      />
      <small className="form-hint">
        Separate addresses with commas. Maximum 20.
      </small>
    </label>
  );
}
