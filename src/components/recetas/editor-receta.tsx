"use client";

import { useMemo, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Boton } from "@/components/ui/boton";
import {
  calcularCostoLinea,
  calcularCostoPorPorcion,
  calcularCostoReceta,
  convertirACantidadBase,
  UNIDADES_CAPTURA_POR_BASE,
  type UnidadBase,
} from "@/lib/calculos/costeo";
import { formatearMoneda } from "@/lib/utils";
import {
  TIPOS_RECETA,
  UNIDADES_RENDIMIENTO,
  type Receta,
  type TipoReceta,
  type UnidadCaptura,
  type UnidadRendimiento,
} from "@/types/entidades";
import { eliminarReceta, guardarReceta, type LineaEntrada } from "@/app/recetas/acciones";

type OpcionIngrediente = {
  id: string;
  nombre: string;
  unidadBase: UnidadBase;
  costoNeto: number;
};

type OpcionSubReceta = {
  id: string;
  nombre: string;
  unidadBase: UnidadBase;
  costoPorPorcion: number;
};

type LineaInicial = {
  ingredienteId: string | null;
  subRecetaId: string | null;
  cantidadBruta: number;
  unidad: UnidadCaptura;
};

type LineaEditor = {
  clave: string;
  itemId: string;
  cantidadBruta: string;
  unidad: UnidadCaptura | "";
};

function crearLineaVacia(clave: string): LineaEditor {
  return { clave, itemId: "", cantidadBruta: "", unidad: "" };
}

function lineaAEntrada(linea: LineaEditor): LineaEntrada | null {
  if (!linea.itemId || !linea.unidad) return null;
  const cantidad = Number(linea.cantidadBruta);
  if (!Number.isFinite(cantidad) || cantidad <= 0) return null;

  const [tipoItem, id] = linea.itemId.split(":");
  return {
    ingrediente_id: tipoItem === "ingrediente" ? id : null,
    sub_receta_id: tipoItem === "subreceta" ? id : null,
    cantidad_bruta: cantidad,
    unidad: linea.unidad,
  };
}

export function EditorReceta({
  receta,
  lineasIniciales,
  ingredientes,
  subRecetas,
}: {
  receta?: Receta;
  lineasIniciales: LineaInicial[];
  ingredientes: OpcionIngrediente[];
  subRecetas: OpcionSubReceta[];
}) {
  const ingredientesPorId = useMemo(() => new Map(ingredientes.map((i) => [i.id, i])), [ingredientes]);
  const subRecetasPorId = useMemo(() => new Map(subRecetas.map((s) => [s.id, s])), [subRecetas]);

  const [codigo, setCodigo] = useState(receta?.codigo ?? "");
  const [nombre, setNombre] = useState(receta?.nombre ?? "");
  const [tipo, setTipo] = useState<TipoReceta>(receta?.tipo ?? "sub_receta");
  const [rendimientoCantidad, setRendimientoCantidad] = useState(
    receta ? String(receta.rendimiento_cantidad) : "",
  );
  const [rendimientoUnidad, setRendimientoUnidad] = useState<UnidadRendimiento>(
    receta?.rendimiento_unidad ?? "porciones",
  );

  // Claves deterministas ("inicial-N") para las líneas que ya vienen del
  // servidor: este useState corre tanto en el render de servidor como en la
  // hidratación del cliente, y crypto.randomUUID() daría un valor distinto
  // en cada uno, provocando un hydration mismatch. Las líneas que se
  // agregan después (agregarLinea) sí pueden usar randomUUID: solo corren
  // en el cliente, disparadas por un click.
  const [lineas, setLineas] = useState<LineaEditor[]>(() =>
    lineasIniciales.length > 0
      ? lineasIniciales.map((linea, indice) => ({
          clave: `inicial-${indice}`,
          itemId: linea.ingredienteId
            ? `ingrediente:${linea.ingredienteId}`
            : `subreceta:${linea.subRecetaId}`,
          cantidadBruta: String(linea.cantidadBruta),
          unidad: linea.unidad,
        }))
      : [crearLineaVacia("inicial-0")],
  );

  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();
  const [eliminando, iniciarEliminacion] = useTransition();

  function actualizarLinea(clave: string, cambios: Partial<LineaEditor>) {
    setLineas((actuales) => actuales.map((linea) => (linea.clave === clave ? { ...linea, ...cambios } : linea)));
  }

  function agregarLinea() {
    setLineas((actuales) => [...actuales, crearLineaVacia(crypto.randomUUID())]);
  }

  function quitarLinea(clave: string) {
    setLineas((actuales) => actuales.filter((linea) => linea.clave !== clave));
  }

  function itemDeLinea(linea: LineaEditor) {
    if (!linea.itemId) return null;
    const [tipoItem, id] = linea.itemId.split(":");
    if (tipoItem === "ingrediente") {
      const ingrediente = ingredientesPorId.get(id);
      return ingrediente ? { unidadBase: ingrediente.unidadBase, costoNetoBase: ingrediente.costoNeto } : null;
    }
    const subReceta = subRecetasPorId.get(id);
    return subReceta ? { unidadBase: subReceta.unidadBase, costoNetoBase: subReceta.costoPorPorcion } : null;
  }

  const costoPorPorcion = useMemo(() => {
    const costosLinea = lineas.map((linea) => {
      const item = itemDeLinea(linea);
      const cantidad = Number(linea.cantidadBruta);
      if (!item || !linea.unidad || !Number.isFinite(cantidad) || cantidad <= 0) return 0;
      try {
        const cantidadBase = convertirACantidadBase(cantidad, linea.unidad, item.unidadBase);
        return calcularCostoLinea(cantidadBase, item.costoNetoBase);
      } catch {
        return 0;
      }
    });

    const rendimiento = Number(rendimientoCantidad);
    if (!Number.isFinite(rendimiento) || rendimiento <= 0) return null;
    return calcularCostoPorPorcion(calcularCostoReceta(costosLinea), rendimiento);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineas, rendimientoCantidad, ingredientesPorId, subRecetasPorId]);

  function guardar() {
    setError(null);

    if (!codigo.trim() || !nombre.trim()) {
      setError("Código y nombre son obligatorios.");
      return;
    }
    const rendimiento = Number(rendimientoCantidad);
    if (!Number.isFinite(rendimiento) || rendimiento <= 0) {
      setError("El rendimiento debe ser mayor a 0.");
      return;
    }
    if (lineas.length === 0) {
      setError("Agrega al menos una línea a la receta.");
      return;
    }

    const lineasEntrada: LineaEntrada[] = [];
    for (const linea of lineas) {
      const entrada = lineaAEntrada(linea);
      if (!entrada) {
        setError("Completa o quita las líneas incompletas.");
        return;
      }
      lineasEntrada.push(entrada);
    }

    iniciarGuardado(async () => {
      const resultado = await guardarReceta(
        receta?.id ?? null,
        {
          codigo: codigo.trim(),
          nombre: nombre.trim(),
          tipo,
          rendimiento_cantidad: rendimiento,
          rendimiento_unidad: rendimientoUnidad,
        },
        lineasEntrada,
      );
      if (resultado?.error) setError(resultado.error);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Input
          etiqueta="Código"
          id="codigo"
          value={codigo}
          onChange={(evento) => setCodigo(evento.target.value)}
          required
        />
        <Input
          etiqueta="Nombre"
          id="nombre"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          required
        />
        <Select
          etiqueta="Tipo"
          id="tipo"
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value as TipoReceta)}
        >
          {TIPOS_RECETA.map((valor) => (
            <option key={valor} value={valor}>
              {valor === "sub_receta" ? "Sub-receta" : "Platillo"}
            </option>
          ))}
        </Select>
        <div className="flex gap-3">
          <Input
            etiqueta="Rinde"
            id="rendimiento_cantidad"
            type="number"
            min="0"
            step="0.001"
            value={rendimientoCantidad}
            onChange={(evento) => setRendimientoCantidad(evento.target.value)}
            className="flex-1"
            required
          />
          <Select
            etiqueta="Unidad de rendimiento"
            id="rendimiento_unidad"
            value={rendimientoUnidad}
            onChange={(evento) => setRendimientoUnidad(evento.target.value as UnidadRendimiento)}
            className="flex-1"
          >
            {UNIDADES_RENDIMIENTO.map((valor) => (
              <option key={valor} value={valor}>
                {valor}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-medium">Líneas</h2>
          <Boton type="button" variante="secundario" onClick={agregarLinea}>
            + Línea
          </Boton>
        </div>

        <div className="space-y-3">
          {lineas.map((linea) => {
            const item = itemDeLinea(linea);
            const unidadesDisponibles = item ? UNIDADES_CAPTURA_POR_BASE[item.unidadBase] : [];

            return (
              <div key={linea.clave} className="rounded-lg border border-neutral-200 p-3">
                <Select
                  id={`item-${linea.clave}`}
                  value={linea.itemId}
                  onChange={(evento) => {
                    const nuevoItemId = evento.target.value;
                    const [tipoItem, id] = nuevoItemId.split(":");
                    const nuevoItem =
                      tipoItem === "ingrediente" ? ingredientesPorId.get(id) : subRecetasPorId.get(id);
                    const unidadesNuevas = nuevoItem ? UNIDADES_CAPTURA_POR_BASE[nuevoItem.unidadBase] : [];
                    actualizarLinea(linea.clave, {
                      itemId: nuevoItemId,
                      unidad: unidadesNuevas.length === 1 ? unidadesNuevas[0] : "",
                    });
                  }}
                >
                  <option value="">Selecciona un insumo o sub-receta...</option>
                  <optgroup label="Insumos">
                    {ingredientes.map((opcion) => (
                      <option key={opcion.id} value={`ingrediente:${opcion.id}`}>
                        {opcion.nombre}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Sub-recetas">
                    {subRecetas.map((opcion) => (
                      <option key={opcion.id} value={`subreceta:${opcion.id}`}>
                        {opcion.nombre}
                      </option>
                    ))}
                  </optgroup>
                </Select>

                <div className="mt-2 flex items-end gap-2">
                  <Input
                    etiqueta="Cantidad"
                    id={`cantidad-${linea.clave}`}
                    type="number"
                    min="0"
                    step="0.001"
                    value={linea.cantidadBruta}
                    onChange={(evento) => actualizarLinea(linea.clave, { cantidadBruta: evento.target.value })}
                    className="flex-1"
                  />
                  <Select
                    etiqueta="Unidad"
                    id={`unidad-${linea.clave}`}
                    value={linea.unidad}
                    onChange={(evento) =>
                      actualizarLinea(linea.clave, { unidad: evento.target.value as UnidadCaptura })
                    }
                    disabled={unidadesDisponibles.length === 0}
                    className="flex-1"
                  >
                    <option value="">--</option>
                    {unidadesDisponibles.map((valor) => (
                      <option key={valor} value={valor}>
                        {valor}
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => quitarLinea(linea.clave)}
                    className="shrink-0 px-2 py-3 text-sm text-neutral-400"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-neutral-600">
        Costo por {rendimientoUnidad === "porciones" ? "porción" : rendimientoUnidad}:{" "}
        {costoPorPorcion === null ? "—" : formatearMoneda(costoPorPorcion)}
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-3">
        <Boton type="button" disabled={guardando} onClick={guardar} className="flex-1">
          {guardando ? "Guardando..." : "Guardar"}
        </Boton>
        {receta && (
          <Boton
            type="button"
            variante="peligro"
            disabled={eliminando}
            onClick={() => {
              const confirmado = confirm(
                `¿Eliminar "${receta.nombre}"? Esta acción no se puede deshacer.`,
              );
              if (!confirmado) return;
              setError(null);
              iniciarEliminacion(async () => {
                try {
                  await eliminarReceta(receta.id);
                } catch (errorEliminar) {
                  setError(errorEliminar instanceof Error ? errorEliminar.message : "No se pudo eliminar.");
                }
              });
            }}
          >
            {eliminando ? "Eliminando..." : "Eliminar"}
          </Boton>
        )}
      </div>
    </div>
  );
}
