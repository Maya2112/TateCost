"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatearMoneda, formatearFechaRelativa } from "@/lib/utils";
import type { Receta, TipoReceta } from "@/types/entidades";

type RecetaConCosto = Receta & { costoPorPorcion: number };

export function TablaRecetas({ recetas }: { recetas: RecetaConCosto[] }) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<TipoReceta | "">("");

  const filtradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return recetas.filter((receta) => {
      const coincideTermino = !termino || receta.nombre.toLowerCase().includes(termino);
      const coincideTipo = !filtroTipo || receta.tipo === filtroTipo;
      return coincideTermino && coincideTipo;
    });
  }, [busqueda, filtroTipo, recetas]);

  return (
    <div>
      <div className="mb-4 flex gap-3">
        <Input
          placeholder="Buscar por nombre..."
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          className="flex-1"
        />
        <Select
          value={filtroTipo}
          onChange={(evento) => setFiltroTipo(evento.target.value as TipoReceta | "")}
          className="w-40 shrink-0"
        >
          <option value="">Todas</option>
          <option value="sub_receta">Sub-recetas</option>
          <option value="platillo">Platillos</option>
        </Select>
      </div>

      {filtradas.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-500">
          {recetas.length === 0
            ? "Todavía no hay recetas."
            : "No hay recetas que coincidan con la búsqueda."}
        </p>
      )}

      <ul className="divide-y divide-neutral-200">
        {filtradas.map((receta) => (
          <li key={receta.id} className="py-3">
            <Link href={`/recetas/${receta.id}`} className="block">
              <p className="truncate font-medium">{receta.nombre}</p>
              <p className="truncate text-xs text-neutral-500">
                {receta.tipo === "sub_receta" ? "Sub-receta" : "Platillo"} · costo por{" "}
                {receta.rendimiento_unidad === "porciones" ? "porción" : receta.rendimiento_unidad}{" "}
                {formatearMoneda(receta.costoPorPorcion)} · {formatearFechaRelativa(receta.actualizado_en)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
