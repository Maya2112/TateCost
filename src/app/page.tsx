import { crearClienteServidor } from "@/lib/supabase/server";

export default async function Dashboard() {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="px-4 py-8">
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Sesión iniciada como {user?.email}
      </p>
      <p className="mt-6 text-sm text-neutral-400">
        Eventos del mes, utilidad acumulada y punto de equilibrio llegan en
        una fase posterior.
      </p>
    </div>
  );
}
