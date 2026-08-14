export function calcularCostoNeto(precioCompra: number, mermaPct: number): number {
  return precioCompra / (1 - mermaPct);
}

// Unidad en la que se captura una línea de receta. 'porciones' (captura) y
// 'pza' son conceptos distintos: 'porciones' mide fracción de rendimiento
// de una sub-receta, 'pza' mide unidad de compra de un insumo. No se
// mezclan aunque el factor de conversión sea el mismo (1 a 1).
export type UnidadCaptura = "g" | "kg" | "ml" | "lt" | "pza" | "paquete" | "porciones";

// Unidad base sobre la que está expresado el costo neto de lo que se está
// costeando: unidad_compra de un insumo, o rendimiento_unidad de una
// sub-receta.
export type UnidadBase = "kg" | "lt" | "pza" | "paquete" | "porciones";

const FACTORES_CONVERSION: Record<UnidadCaptura, Partial<Record<UnidadBase, number>>> = {
  g: { kg: 0.001 },
  kg: { kg: 1 },
  ml: { lt: 0.001 },
  lt: { lt: 1 },
  pza: { pza: 1 },
  paquete: { paquete: 1 },
  porciones: { porciones: 1 },
};

// Unidades de captura permitidas según la unidad base de lo referenciado;
// se deriva de FACTORES_CONVERSION para que el editor de recetas no pueda
// ofrecer una combinación que después convertirACantidadBase rechazaría.
export const UNIDADES_CAPTURA_POR_BASE: Record<UnidadBase, UnidadCaptura[]> = (() => {
  const resultado: Record<UnidadBase, UnidadCaptura[]> = {
    kg: [],
    lt: [],
    pza: [],
    paquete: [],
    porciones: [],
  };
  for (const [captura, bases] of Object.entries(FACTORES_CONVERSION) as [
    UnidadCaptura,
    Partial<Record<UnidadBase, number>>,
  ][]) {
    for (const base of Object.keys(bases) as UnidadBase[]) {
      resultado[base].push(captura);
    }
  }
  return resultado;
})();

export function convertirACantidadBase(
  cantidad: number,
  unidadCaptura: UnidadCaptura,
  unidadBase: UnidadBase,
): number {
  const factor = FACTORES_CONVERSION[unidadCaptura]?.[unidadBase];
  if (factor === undefined) {
    throw new Error(`No se puede capturar en "${unidadCaptura}" para una unidad base "${unidadBase}".`);
  }
  return cantidad * factor;
}

export function calcularCostoLinea(cantidadEnUnidadBase: number, costoNetoUnidadBase: number): number {
  return cantidadEnUnidadBase * costoNetoUnidadBase;
}

export function calcularCostoReceta(costosLinea: number[]): number {
  return costosLinea.reduce((suma, costo) => suma + costo, 0);
}

export function calcularCostoPorPorcion(costoReceta: number, rendimientoCantidad: number): number {
  if (rendimientoCantidad <= 0) return 0;
  return costoReceta / rendimientoCantidad;
}

export type LineaResolver = {
  recetaId: string;
  ingredienteId: string | null;
  subRecetaId: string | null;
  cantidadBruta: number;
  unidad: UnidadCaptura;
};

export type RecetaResolver = {
  id: string;
  rendimientoCantidad: number;
  rendimientoUnidad: UnidadBase;
};

export type CostoIngredienteResolver = {
  costoNeto: number;
  unidadBase: UnidadBase;
};

function costoDeLinea(
  linea: LineaResolver,
  recetasPorId: Map<string, RecetaResolver>,
  costosResueltos: Map<string, number>,
  costosIngredientes: Map<string, CostoIngredienteResolver>,
): number {
  if (linea.ingredienteId !== null) {
    const costo = costosIngredientes.get(linea.ingredienteId);
    if (!costo) return 0;
    const cantidadBase = convertirACantidadBase(linea.cantidadBruta, linea.unidad, costo.unidadBase);
    return calcularCostoLinea(cantidadBase, costo.costoNeto);
  }

  const subReceta = linea.subRecetaId ? recetasPorId.get(linea.subRecetaId) : undefined;
  const costoPorPorcionSub = linea.subRecetaId ? costosResueltos.get(linea.subRecetaId) : undefined;
  if (!subReceta || costoPorPorcionSub === undefined) return 0;

  const cantidadBase = convertirACantidadBase(linea.cantidadBruta, linea.unidad, subReceta.rendimientoUnidad);
  return calcularCostoLinea(cantidadBase, costoPorPorcionSub);
}

// Resuelve el costo por porción de todas las recetas (sub-recetas y
// platillos) a partir de sus líneas, respetando dependencias anidadas: una
// sub-receta se resuelve antes que cualquier receta que la use como línea.
// La base de datos ya impide ciclos (ver prevenir_ciclo_receta), por lo que
// siempre debe ser posible resolver todo el conjunto.
export function resolverCostosPorPorcion(
  recetas: RecetaResolver[],
  lineas: LineaResolver[],
  costosIngredientes: Map<string, CostoIngredienteResolver>,
): Map<string, number> {
  const recetasPorId = new Map(recetas.map((receta) => [receta.id, receta]));
  const lineasPorReceta = new Map<string, LineaResolver[]>();
  for (const linea of lineas) {
    const lista = lineasPorReceta.get(linea.recetaId) ?? [];
    lista.push(linea);
    lineasPorReceta.set(linea.recetaId, lista);
  }

  const costosResueltos = new Map<string, number>();
  let pendientes = recetas.map((receta) => receta.id);

  while (pendientes.length > 0) {
    const siguientesPendientes: string[] = [];
    let resolvioAlguna = false;

    for (const id of pendientes) {
      const lineasReceta = lineasPorReceta.get(id) ?? [];
      const faltaDependencia = lineasReceta.some(
        (linea) => linea.subRecetaId !== null && !costosResueltos.has(linea.subRecetaId),
      );

      if (faltaDependencia) {
        siguientesPendientes.push(id);
        continue;
      }

      const receta = recetasPorId.get(id)!;
      const costosLinea = lineasReceta.map((linea) =>
        costoDeLinea(linea, recetasPorId, costosResueltos, costosIngredientes),
      );
      costosResueltos.set(
        id,
        calcularCostoPorPorcion(calcularCostoReceta(costosLinea), receta.rendimientoCantidad),
      );
      resolvioAlguna = true;
    }

    if (!resolvioAlguna) break;
    pendientes = siguientesPendientes;
  }

  return costosResueltos;
}
