"use client";

import { useState, useTransition } from "react";
import { actualizarPrecioRapido } from "@/app/insumos/acciones";
import { formatearMoneda } from "@/lib/utils";

export function EdicionRapidaPrecio({
  id,
  precioCompra,
}: {
  id: string;
  precioCompra: number;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(String(precioCompra));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  if (!editando) {
    return (
      <button
        type="button"
        onClick={() => {
          setValor(String(precioCompra));
          setError(null);
          setEditando(true);
        }}
        className="shrink-0 underline decoration-dotted underline-offset-2"
      >
        {formatearMoneda(precioCompra)}
      </button>
    );
  }

  function guardar() {
    const nuevoPrecio = Number(valor);
    if (!Number.isFinite(nuevoPrecio) || nuevoPrecio < 0) {
      setError("Precio inválido");
      return;
    }
    setError(null);
    iniciarTransicion(async () => {
      try {
        await actualizarPrecioRapido(id, nuevoPrecio);
        setEditando(false);
      } catch {
        setError("No se pudo guardar");
      }
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <input
          type="number"
          min="0"
          step="0.01"
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
          disabled={pendiente}
          autoFocus
          className="w-20 rounded border border-neutral-300 px-2 py-1 text-sm"
        />
        <button
          type="button"
          onClick={guardar}
          disabled={pendiente}
          className="px-1 text-sm font-medium text-neutral-900"
        >
          ✓
        </button>
        <button
          type="button"
          onClick={() => setEditando(false)}
          disabled={pendiente}
          className="px-1 text-sm text-neutral-400"
        >
          ✕
        </button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
