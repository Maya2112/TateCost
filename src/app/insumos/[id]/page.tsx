import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { FormularioInsumo } from "@/components/insumos/formulario-insumo";
import type { Ingrediente } from "@/types/entidades";

async function obtenerFamilias(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
) {
  const { data } = await supabase.from("ingredientes").select("familia");
  const familias = new Set(
    (data ?? []).map((fila) => fila.familia).filter((familia) => familia.length > 0),
  );
  return Array.from(familias).sort();
}

export default async function PaginaInsumo(props: PageProps<"/insumos/[id]">) {
  const { id } = await props.params;
  const supabase = await crearClienteServidor();
  const familias = await obtenerFamilias(supabase);

  if (id === "nuevo") {
    return (
      <div className="px-4 py-6">
        <h1 className="mb-4 text-xl font-semibold">Nuevo insumo</h1>
        <FormularioInsumo familias={familias} />
      </div>
    );
  }

  const { data: ingrediente } = await supabase
    .from("ingredientes")
    .select("*")
    .eq("id", id)
    .single();

  if (!ingrediente) notFound();

  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold">Editar insumo</h1>
      <FormularioInsumo familias={familias} ingrediente={ingrediente as Ingrediente} />
    </div>
  );
}
