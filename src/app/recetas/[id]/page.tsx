import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { EditorReceta } from "@/components/recetas/editor-receta";
import {
  calcularCostoNeto,
  resolverCostosPorPorcion,
  type CostoIngredienteResolver,
  type LineaResolver,
  type RecetaResolver,
} from "@/lib/calculos/costeo";
import type { Ingrediente, Receta, RecetaIngrediente } from "@/types/entidades";

// Filtra las sub-recetas que se le pueden ofrecer a `recetaActualId` como
// línea sin crear un ciclo: excluye la receta misma y cualquier candidata
// que ya dependa (directa o indirectamente) de ella. Es un filtro de UX de
// "mejor esfuerzo" — la garantía real la da el trigger prevenir_ciclo_receta
// de la migración.
function obtenerSubRecetasDisponibles(
  candidatas: Receta[],
  lineas: RecetaIngrediente[],
  recetaActualId: string | null,
): Receta[] {
  if (!recetaActualId) return candidatas;

  const usaDirecto = new Map<string, string[]>();
  for (const linea of lineas) {
    if (!linea.sub_receta_id) continue;
    const lista = usaDirecto.get(linea.receta_id) ?? [];
    lista.push(linea.sub_receta_id);
    usaDirecto.set(linea.receta_id, lista);
  }

  function usaTransitivamente(origenId: string, objetivoId: string): boolean {
    const visitados = new Set<string>();
    const pendientes = [origenId];
    while (pendientes.length > 0) {
      const actual = pendientes.pop()!;
      if (actual === objetivoId) return true;
      if (visitados.has(actual)) continue;
      visitados.add(actual);
      pendientes.push(...(usaDirecto.get(actual) ?? []));
    }
    return false;
  }

  return candidatas.filter(
    (candidata) => candidata.id !== recetaActualId && !usaTransitivamente(candidata.id, recetaActualId),
  );
}

export default async function PaginaReceta(props: PageProps<"/recetas/[id]">) {
  const { id } = await props.params;
  const supabase = await crearClienteServidor();

  const [{ data: recetas }, { data: lineas }, { data: ingredientes }] = await Promise.all([
    supabase.from("recetas").select("*").order("nombre"),
    supabase.from("receta_ingredientes").select("*"),
    supabase.from("ingredientes").select("*").order("nombre"),
  ]);

  const recetasTyped = (recetas as Receta[]) ?? [];
  const lineasTyped = (lineas as RecetaIngrediente[]) ?? [];
  const ingredientesTyped = (ingredientes as Ingrediente[]) ?? [];

  const esNueva = id === "nuevo";
  const recetaActual = esNueva ? undefined : recetasTyped.find((receta) => receta.id === id);

  if (!esNueva && !recetaActual) notFound();

  const costosIngredientes = new Map<string, CostoIngredienteResolver>(
    ingredientesTyped.map((ingrediente) => [
      ingrediente.id,
      {
        costoNeto: calcularCostoNeto(ingrediente.precio_compra, ingrediente.merma_pct),
        unidadBase: ingrediente.unidad_compra,
      },
    ]),
  );

  const recetasResolver: RecetaResolver[] = recetasTyped.map((receta) => ({
    id: receta.id,
    rendimientoCantidad: receta.rendimiento_cantidad,
    rendimientoUnidad: receta.rendimiento_unidad,
  }));

  const lineasResolver: LineaResolver[] = lineasTyped.map((linea) => ({
    recetaId: linea.receta_id,
    ingredienteId: linea.ingrediente_id,
    subRecetaId: linea.sub_receta_id,
    cantidadBruta: linea.cantidad_bruta,
    unidad: linea.unidad,
  }));

  const costosResueltos = resolverCostosPorPorcion(recetasResolver, lineasResolver, costosIngredientes);

  const opcionesIngredientes = ingredientesTyped.map((ingrediente) => ({
    id: ingrediente.id,
    nombre: ingrediente.nombre,
    unidadBase: ingrediente.unidad_compra,
    costoNeto: calcularCostoNeto(ingrediente.precio_compra, ingrediente.merma_pct),
  }));

  const subRecetasCandidatas = recetasTyped.filter((receta) => receta.tipo === "sub_receta");
  const subRecetasDisponibles = obtenerSubRecetasDisponibles(
    subRecetasCandidatas,
    lineasTyped,
    esNueva ? null : id,
  );
  const opcionesSubRecetas = subRecetasDisponibles.map((receta) => ({
    id: receta.id,
    nombre: receta.nombre,
    unidadBase: receta.rendimiento_unidad,
    costoPorPorcion: costosResueltos.get(receta.id) ?? 0,
  }));

  const lineasIniciales = esNueva
    ? []
    : lineasTyped
        .filter((linea) => linea.receta_id === id)
        .map((linea) => ({
          ingredienteId: linea.ingrediente_id,
          subRecetaId: linea.sub_receta_id,
          cantidadBruta: linea.cantidad_bruta,
          unidad: linea.unidad,
        }));

  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold">{esNueva ? "Nueva receta" : "Editar receta"}</h1>
      <EditorReceta
        receta={recetaActual}
        lineasIniciales={lineasIniciales}
        ingredientes={opcionesIngredientes}
        subRecetas={opcionesSubRecetas}
      />
    </div>
  );
}
