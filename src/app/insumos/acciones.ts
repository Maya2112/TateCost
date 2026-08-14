"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import { UNIDADES_COMPRA } from "@/types/entidades";

export type EstadoFormularioInsumo = { error: string } | undefined;

type ResultadoLectura =
  | { error: string }
  | {
      datos: {
        codigo: string;
        nombre: string;
        familia: string;
        unidad_compra: string;
        precio_compra: number;
        merma_pct: number;
      };
    };

function leerDatosFormulario(formData: FormData): ResultadoLectura {
  const codigo = String(formData.get("codigo") ?? "").trim();
  const nombre = String(formData.get("nombre") ?? "").trim();
  const familia = String(formData.get("familia") ?? "").trim();
  const unidadCompra = String(formData.get("unidad_compra") ?? "");
  const precioCompra = Number(formData.get("precio_compra"));
  const mermaPorcentaje = Number(formData.get("merma_pct"));

  if (!codigo || !nombre) {
    return { error: "Código y nombre son obligatorios." };
  }
  if (!UNIDADES_COMPRA.includes(unidadCompra as (typeof UNIDADES_COMPRA)[number])) {
    return { error: "Elige una unidad de compra válida." };
  }
  if (!Number.isFinite(precioCompra) || precioCompra < 0) {
    return { error: "El precio de compra no es válido." };
  }
  if (!Number.isFinite(mermaPorcentaje) || mermaPorcentaje < 0 || mermaPorcentaje >= 100) {
    return { error: "La merma debe ser un porcentaje entre 0 y 99." };
  }

  return {
    datos: {
      codigo,
      nombre,
      familia,
      unidad_compra: unidadCompra,
      precio_compra: precioCompra,
      merma_pct: mermaPorcentaje / 100,
    },
  };
}

function mensajeErrorGuardado(codigoError: string | undefined) {
  return codigoError === "23505"
    ? "Ya existe un insumo con ese código."
    : "No se pudo guardar el insumo.";
}

export async function crearIngrediente(
  _estadoPrevio: EstadoFormularioInsumo,
  formData: FormData,
): Promise<EstadoFormularioInsumo> {
  const resultado = leerDatosFormulario(formData);
  if ("error" in resultado) return resultado;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("ingredientes").insert(resultado.datos);

  if (error) return { error: mensajeErrorGuardado(error.code) };

  revalidatePath("/insumos");
  redirect("/insumos");
}

export async function actualizarIngrediente(
  id: string,
  _estadoPrevio: EstadoFormularioInsumo,
  formData: FormData,
): Promise<EstadoFormularioInsumo> {
  const resultado = leerDatosFormulario(formData);
  if ("error" in resultado) return resultado;

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("ingredientes")
    .update(resultado.datos)
    .eq("id", id);

  if (error) return { error: mensajeErrorGuardado(error.code) };

  revalidatePath("/insumos");
  redirect("/insumos");
}

export async function actualizarPrecioRapido(id: string, precioCompra: number) {
  if (!Number.isFinite(precioCompra) || precioCompra < 0) {
    throw new Error("Precio inválido.");
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("ingredientes")
    .update({ precio_compra: precioCompra })
    .eq("id", id);

  if (error) throw new Error("No se pudo actualizar el precio.");

  revalidatePath("/insumos");
}

export async function eliminarIngrediente(id: string) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("ingredientes").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      const { data } = await supabase
        .from("receta_ingredientes")
        .select("receta_id")
        .eq("ingrediente_id", id);
      const numRecetas = new Set((data ?? []).map((fila) => fila.receta_id)).size;
      throw new Error(`Este insumo está en uso en ${numRecetas} receta(s), no se puede eliminar.`);
    }
    throw new Error("No se pudo eliminar el insumo.");
  }

  revalidatePath("/insumos");
  redirect("/insumos");
}
