"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Boton } from "@/components/ui/boton";
import { calcularCostoNeto } from "@/lib/calculos/costeo";
import { formatearMoneda } from "@/lib/utils";
import { UNIDADES_COMPRA, type Ingrediente } from "@/types/entidades";
import {
  actualizarIngrediente,
  crearIngrediente,
  eliminarIngrediente,
  type EstadoFormularioInsumo,
} from "@/app/insumos/acciones";

export function FormularioInsumo({
  ingrediente,
  familias,
}: {
  ingrediente?: Ingrediente;
  familias: string[];
}) {
  const accion = ingrediente
    ? actualizarIngrediente.bind(null, ingrediente.id)
    : crearIngrediente;

  const [estado, ejecutarAccion, guardando] = useActionState<
    EstadoFormularioInsumo,
    FormData
  >(accion, undefined);

  const [precioCompra, setPrecioCompra] = useState(
    ingrediente ? String(ingrediente.precio_compra) : "",
  );
  const [mermaPct, setMermaPct] = useState(
    ingrediente ? String(ingrediente.merma_pct * 100) : "0",
  );
  const [eliminando, iniciarEliminacion] = useTransition();
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  const costoNeto = useMemo(() => {
    const precio = Number(precioCompra);
    const merma = Number(mermaPct) / 100;
    if (!Number.isFinite(precio) || !Number.isFinite(merma) || merma >= 1) {
      return null;
    }
    return calcularCostoNeto(precio, merma);
  }, [precioCompra, mermaPct]);

  return (
    <form action={ejecutarAccion} className="space-y-4">
      <Input
        etiqueta="Código"
        id="codigo"
        name="codigo"
        defaultValue={ingrediente?.codigo}
        required
      />
      <Input
        etiqueta="Nombre"
        id="nombre"
        name="nombre"
        defaultValue={ingrediente?.nombre}
        required
      />
      <Input
        etiqueta="Familia"
        id="familia"
        name="familia"
        list="familias-existentes"
        defaultValue={ingrediente?.familia}
      />
      <datalist id="familias-existentes">
        {familias.map((familia) => (
          <option key={familia} value={familia} />
        ))}
      </datalist>

      <Select
        etiqueta="Unidad de compra"
        id="unidad_compra"
        name="unidad_compra"
        defaultValue={ingrediente?.unidad_compra ?? ""}
        required
      >
        <option value="" disabled>
          Selecciona una unidad
        </option>
        {UNIDADES_COMPRA.map((unidad) => (
          <option key={unidad} value={unidad}>
            {unidad}
          </option>
        ))}
      </Select>

      <Input
        etiqueta="Precio de compra (MXN)"
        id="precio_compra"
        name="precio_compra"
        type="number"
        min="0"
        step="0.01"
        value={precioCompra}
        onChange={(evento) => setPrecioCompra(evento.target.value)}
        required
      />

      <Input
        etiqueta="Merma (%)"
        id="merma_pct"
        name="merma_pct"
        type="number"
        min="0"
        max="99"
        step="0.1"
        value={mermaPct}
        onChange={(evento) => setMermaPct(evento.target.value)}
        required
      />

      <p className="text-sm text-neutral-600">
        Costo neto: {costoNeto === null ? "—" : formatearMoneda(costoNeto)}
      </p>

      {estado?.error && <p className="text-sm text-red-600">{estado.error}</p>}
      {errorEliminar && <p className="text-sm text-red-600">{errorEliminar}</p>}

      <div className="flex gap-3">
        <Boton type="submit" disabled={guardando} className="flex-1">
          {guardando ? "Guardando..." : "Guardar"}
        </Boton>
        {ingrediente && (
          <Boton
            type="button"
            variante="peligro"
            disabled={eliminando}
            onClick={() => {
              const confirmado = confirm(
                `¿Eliminar "${ingrediente.nombre}"? Esta acción no se puede deshacer.`,
              );
              if (!confirmado) return;
              setErrorEliminar(null);
              iniciarEliminacion(async () => {
                try {
                  await eliminarIngrediente(ingrediente.id);
                } catch (error) {
                  setErrorEliminar(error instanceof Error ? error.message : "No se pudo eliminar.");
                }
              });
            }}
          >
            {eliminando ? "Eliminando..." : "Eliminar"}
          </Boton>
        )}
      </div>
    </form>
  );
}
