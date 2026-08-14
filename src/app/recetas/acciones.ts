"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  TIPOS_RECETA,
  UNIDADES_CAPTURA,
  UNIDADES_RENDIMIENTO,
  type TipoReceta,
  type UnidadCaptura,
  type UnidadRendimiento,
} from "@/types/entidades";

export type DatosReceta = {
  codigo: string;
  nombre: string;
  tipo: TipoReceta;
  rendimiento_cantidad: number;
  rendimiento_unidad: UnidadRendimiento;
};

export type LineaEntrada = {
  ingrediente_id: string | null;
  sub_receta_id: string | null;
  cantidad_bruta: number;
  unidad: UnidadCaptura;
};

export type ResultadoGuardarReceta = { error: string } | undefined;

function validarDatosReceta(datos: DatosReceta): string | null {
  if (!datos.codigo.trim() || !datos.nombre.trim()) {
    return "Código y nombre son obligatorios.";
  }
  if (!TIPOS_RECETA.includes(datos.tipo)) {
    return "Elige un tipo de receta válido.";
  }
  if (!Number.isFinite(datos.rendimiento_cantidad) || datos.rendimiento_cantidad <= 0) {
    return "El rendimiento debe ser mayor a 0.";
  }
  if (!UNIDADES_RENDIMIENTO.includes(datos.rendimiento_unidad)) {
    return "Elige una unidad de rendimiento válida.";
  }
  return null;
}

function validarLineas(lineas: LineaEntrada[]): string | null {
  if (lineas.length === 0) {
    return "Agrega al menos una línea a la receta.";
  }
  for (const linea of lineas) {
    const tieneUnaReferencia =
      (linea.ingrediente_id !== null) !== (linea.sub_receta_id !== null);
    if (!tieneUnaReferencia) {
      return "Cada línea debe tener un insumo o una sub-receta, no ambos.";
    }
    if (!Number.isFinite(linea.cantidad_bruta) || linea.cantidad_bruta <= 0) {
      return "Cada línea debe tener una cantidad mayor a 0.";
    }
    if (!UNIDADES_CAPTURA.includes(linea.unidad)) {
      return "Alguna línea tiene una unidad inválida.";
    }
  }
  return null;
}

function mensajeErrorGuardadoReceta(codigoError: string | undefined): string {
  return codigoError === "23505"
    ? "Ya existe una receta con ese código."
    : "No se pudo guardar la receta.";
}

function mensajeErrorLineas(error: { code?: string; message: string }): string {
  // P0001 = las excepciones que lanzan los triggers de la migración
  // (validar_tipo_sub_receta, prevenir_ciclo_receta); ya vienen en español
  // y son seguras de mostrar tal cual.
  if (error.code === "P0001") return error.message;
  if (error.code === "23514") return "Alguna línea tiene una cantidad o unidad inválida.";
  return "No se pudo guardar las líneas de la receta.";
}

export async function guardarReceta(
  id: string | null,
  datos: DatosReceta,
  lineas: LineaEntrada[],
): Promise<ResultadoGuardarReceta> {
  const errorDatos = validarDatosReceta(datos);
  if (errorDatos) return { error: errorDatos };

  const errorLineas = validarLineas(lineas);
  if (errorLineas) return { error: errorLineas };

  const supabase = await crearClienteServidor();

  let recetaId = id;
  if (recetaId) {
    const { error } = await supabase.from("recetas").update(datos).eq("id", recetaId);
    if (error) return { error: mensajeErrorGuardadoReceta(error.code) };
  } else {
    const { data, error } = await supabase.from("recetas").insert(datos).select("id").single();
    if (error) return { error: mensajeErrorGuardadoReceta(error.code) };
    recetaId = data.id;
  }

  // Reemplazo completo de las líneas (borrar + insertar). No es atómico,
  // pero es aceptable para el MVP con 3 usuarias de confianza editando una
  // receta a la vez; si esto se generaliza a más usuarias concurrentes,
  // conviene mover esto a una función de Postgres transaccional.
  const { error: errorBorrar } = await supabase
    .from("receta_ingredientes")
    .delete()
    .eq("receta_id", recetaId);
  if (errorBorrar) return { error: "No se pudo actualizar las líneas de la receta." };

  const { error: errorInsertar } = await supabase
    .from("receta_ingredientes")
    .insert(lineas.map((linea) => ({ ...linea, receta_id: recetaId })));
  if (errorInsertar) return { error: mensajeErrorLineas(errorInsertar) };

  revalidatePath("/recetas");
  redirect("/recetas");
}

export async function eliminarReceta(id: string) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("recetas").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      const { data } = await supabase
        .from("receta_ingredientes")
        .select("receta_id")
        .eq("sub_receta_id", id);
      const numRecetas = new Set((data ?? []).map((fila) => fila.receta_id)).size;
      throw new Error(`Esta receta está en uso en ${numRecetas} receta(s), no se puede eliminar.`);
    }
    throw new Error("No se pudo eliminar la receta.");
  }

  revalidatePath("/recetas");
  redirect("/recetas");
}
