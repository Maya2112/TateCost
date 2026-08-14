import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/server";
import { TablaInsumos } from "@/components/insumos/tabla-insumos";
import { Boton } from "@/components/ui/boton";
import type { Ingrediente } from "@/types/entidades";

export default async function PaginaInsumos() {
  const supabase = await crearClienteServidor();
  const { data: ingredientes } = await supabase
    .from("ingredientes")
    .select("*")
    .order("nombre");

  return (
    <div className="px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Insumos</h1>
        <Link href="/insumos/nuevo">
          <Boton>+ Nuevo</Boton>
        </Link>
      </div>
      <TablaInsumos ingredientes={(ingredientes as Ingrediente[]) ?? []} />
    </div>
  );
}
