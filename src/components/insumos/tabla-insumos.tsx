"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { EdicionRapidaPrecio } from "./edicion-rapida-precio";
import { calcularCostoNeto } from "@/lib/calculos/costeo";
import { formatearMoneda, formatearFechaRelativa } from "@/lib/utils";
import type { Ingrediente } from "@/types/entidades";

export function TablaInsumos({ ingredientes }: { ingredientes: Ingrediente[] }) {
  const [busqueda, setBusqueda] = useState("");

  const filtrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return ingredientes;
    return ingredientes.filter(
      (ingrediente) =>
        ingrediente.nombre.toLowerCase().includes(termino) ||
        ingrediente.familia.toLowerCase().includes(termino),
    );
  }, [busqueda, ingredientes]);

  return (
    <div>
      <Input
        placeholder="Buscar por nombre o familia..."
        value={busqueda}
        onChange={(evento) => setBusqueda(evento.target.value)}
        className="mb-4"
      />

      {filtrados.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-500">
          {ingredientes.length === 0
            ? "Todavía no hay insumos."
            : "No hay insumos que coincidan con la búsqueda."}
        </p>
      )}

      <ul className="divide-y divide-neutral-200">
        {filtrados.map((ingrediente) => (
          <li key={ingrediente.id} className="flex items-center justify-between gap-3 py-3">
            <Link href={`/insumos/${ingrediente.id}`} className="min-w-0 flex-1">
              <p className="truncate font-medium">{ingrediente.nombre}</p>
              <p className="truncate text-xs text-neutral-500">
                {ingrediente.familia || "Sin familia"} · costo neto{" "}
                {formatearMoneda(
                  calcularCostoNeto(ingrediente.precio_compra, ingrediente.merma_pct),
                )}{" "}
                · {formatearFechaRelativa(ingrediente.actualizado_en)}
              </p>
            </Link>
            <EdicionRapidaPrecio
              id={ingrediente.id}
              precioCompra={ingrediente.precio_compra}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
