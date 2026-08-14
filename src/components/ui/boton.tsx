import type { ButtonHTMLAttributes } from "react";

type Variante = "primario" | "secundario" | "peligro";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
};

const ESTILOS_VARIANTE: Record<Variante, string> = {
  primario: "bg-neutral-900 text-white",
  secundario: "border border-neutral-300 text-neutral-900",
  peligro: "bg-red-600 text-white",
};

export function Boton({ variante = "primario", className = "", ...props }: Props) {
  return (
    <button
      className={`rounded-lg px-4 py-3 text-base font-medium disabled:opacity-50 ${ESTILOS_VARIANTE[variante]} ${className}`}
      {...props}
    />
  );
}
