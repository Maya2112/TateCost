import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { TablaRecetas } from "@/components/recetas/tabla-recetas";
import { Boton } from "@/components/ui/boton";
import {
  calcularCostoNeto,
  resolverCostosPorPorcion,
  type CostoIngredienteResolver,
  type LineaResolver,
  type RecetaResolver,
} from "@/lib/calculos/costeo";
import type { Ingrediente, Receta, RecetaIngrediente } from "@/types/entidades";

export default async function PaginaRecetas() {
  const supabase = await crearClienteServidor();

  const [{ data: recetas }, { data: lineas }, { data: ingredientes }] = await Promise.all([
    supabase.from("recetas").select("*").order("nombre"),
    supabase.from("receta_ingredientes").select("*"),
    supabase.from("ingredientes").select("*"),
  ]);

  const recetasTyped = (recetas as Receta[]) ?? [];
  const lineasTyped = (lineas as RecetaIngrediente[]) ?? [];
  const ingredientesTyped = (ingredientes as Ingrediente[]) ?? [];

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

  const recetasConCosto = recetasTyped.map((receta) => ({
    ...receta,
    costoPorPorcion: costosResueltos.get(receta.id) ?? 0,
  }));

  return (
    <div className="px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Recetas</h1>
        <Link href="/recetas/nuevo">
          <Boton>+ Nueva</Boton>
        </Link>
      </div>
      <TablaRecetas recetas={recetasConCosto} />
    </div>
  );
}
