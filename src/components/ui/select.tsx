import type { SelectHTMLAttributes } from "react";

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta?: string;
};

export function Select({ etiqueta, id, className = "", children, ...props }: Props) {
  return (
    <div>
      {etiqueta && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {etiqueta}
        </label>
      )}
      <select
        id={id}
        className={`w-full rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-neutral-900 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
