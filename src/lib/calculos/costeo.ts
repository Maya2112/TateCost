export function calcularCostoNeto(precioCompra: number, mermaPct: number): number {
  return precioCompra / (1 - mermaPct);
}
