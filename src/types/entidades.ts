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
