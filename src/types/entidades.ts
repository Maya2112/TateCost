export type UnidadCompra = "kg" | "lt" | "pza" | "paquete";

export const UNIDADES_COMPRA: UnidadCompra[] = ["kg", "lt", "pza", "paquete"];

export type Ingrediente = {
  id: string;
  codigo: string;
  nombre: string;
  familia: string;
  unidad_compra: UnidadCompra;
  precio_compra: number;
  merma_pct: number;
  actualizado_en: string;
};

export type TipoReceta = "sub_receta" | "platillo";

export const TIPOS_RECETA: TipoReceta[] = ["sub_receta", "platillo"];

export type UnidadRendimiento = "porciones" | "kg" | "lt" | "pza";

export const UNIDADES_RENDIMIENTO: UnidadRendimiento[] = ["porciones", "kg", "lt", "pza"];

// Debe coincidir con lib/calculos/costeo.ts (UnidadCaptura); se repite aquí
// como tipo propio de la app, la validación real vive en el CHECK de la
// migración y en las funciones puras del motor.
export type UnidadCaptura = "g" | "kg" | "ml" | "lt" | "pza" | "paquete" | "porciones";

export const UNIDADES_CAPTURA: UnidadCaptura[] = ["g", "kg", "ml", "lt", "pza", "paquete", "porciones"];

export type Receta = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoReceta;
  rendimiento_cantidad: number;
  rendimiento_unidad: UnidadRendimiento;
  actualizado_en: string;
};

export type RecetaIngrediente = {
  id: string;
  receta_id: string;
  ingrediente_id: string | null;
  sub_receta_id: string | null;
  cantidad_bruta: number;
  unidad: UnidadCaptura;
};
