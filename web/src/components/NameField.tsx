import { Input } from "./ui";

export const MAX_NAME = 16;

export function NameField({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-muted">Your name</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_NAME}
        placeholder="e.g. Speedy Gonzeus"
        autoComplete="nickname"
        autoFocus={autoFocus}
        required
      />
    </label>
  );
}
