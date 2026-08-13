"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/client";

const ENLACES = [
  { href: "/", etiqueta: "Inicio" },
  { href: "/insumos", etiqueta: "Insumos" },
  { href: "/recetas", etiqueta: "Recetas" },
  { href: "/paquetes", etiqueta: "Paquetes" },
  { href: "/eventos", etiqueta: "Eventos" },
];

export function NavegacionInferior() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname.startsWith("/login")) {
    return null;
  }

  async function cerrarSesion() {
    const supabase = crearClienteNavegador();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <nav className="sticky bottom-0 border-t border-neutral-200 bg-white">
      <ul className="flex justify-between">
        {ENLACES.map((enlace) => {
          const activo =
            enlace.href === "/"
              ? pathname === "/"
              : pathname.startsWith(enlace.href);

          return (
            <li key={enlace.href} className="flex-1">
              <Link
                href={enlace.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${
                  activo
                    ? "font-medium text-neutral-900"
                    : "text-neutral-500"
                }`}
              >
                {enlace.etiqueta}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={cerrarSesion}
            className="flex w-full flex-col items-center gap-0.5 py-2 text-xs text-neutral-500"
          >
            Salir
          </button>
        </li>
      </ul>
    </nav>
  );
}
