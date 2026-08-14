import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta?: string;
  error?: string;
};

export function Input({ etiqueta, error, id, className = "", ...props }: Props) {
  return (
    <div>
      {etiqueta && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {etiqueta}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-lg border px-4 py-3 text-base outline-none focus:border-neutral-900 ${
          error ? "border-red-500" : "border-neutral-300"
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
