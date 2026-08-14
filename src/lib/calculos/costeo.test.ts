import { describe, expect, it } from "vitest";
import {
  calcularCostoLinea,
  calcularCostoNeto,
  calcularCostoPorPorcion,
  calcularCostoReceta,
  convertirACantidadBase,
  resolverCostosPorPorcion,
  type CostoIngredienteResolver,
  type LineaResolver,
  type RecetaResolver,
} from "./costeo";

describe("calcularCostoNeto", () => {
  it("devuelve el mismo precio cuando no hay merma", () => {
    expect(calcularCostoNeto(100, 0)).toBe(100);
  });

  it("sube el costo proporcionalmente a la merma", () => {
    expect(calcularCostoNeto(100, 0.2)).toBeCloseTo(125);
  });

  it("refleja mermas altas cercanas al 100%", () => {
    expect(calcularCostoNeto(50, 0.9)).toBeCloseTo(500);
  });
});

describe("convertirACantidadBase", () => {
  it("convierte gramos a kg", () => {
    expect(convertirACantidadBase(500, "g", "kg")).toBeCloseTo(0.5);
  });

  it("convierte mililitros a litros", () => {
    expect(convertirACantidadBase(250, "ml", "lt")).toBeCloseTo(0.25);
  });

  it("deja pasar unidades ya en su base sin cambio", () => {
    expect(convertirACantidadBase(3, "kg", "kg")).toBe(3);
    expect(convertirACantidadBase(3, "pza", "pza")).toBe(3);
    expect(convertirACantidadBase(3, "porciones", "porciones")).toBe(3);
  });

  it("rechaza combinaciones incompatibles", () => {
    expect(() => convertirACantidadBase(1, "g", "lt")).toThrow();
    expect(() => convertirACantidadBase(1, "pza", "kg")).toThrow();
    expect(() => convertirACantidadBase(1, "porciones", "pza")).toThrow();
  });
});

describe("calcularCostoLinea / calcularCostoReceta / calcularCostoPorPorcion", () => {
  it("multiplica cantidad por costo neto", () => {
    expect(calcularCostoLinea(2, 30)).toBe(60);
  });

  it("suma los costos de línea", () => {
    expect(calcularCostoReceta([60, 15, 5])).toBe(80);
  });

  it("divide el costo de la receta entre el rendimiento", () => {
    expect(calcularCostoPorPorcion(80, 40)).toBe(2);
  });

  it("devuelve 0 si el rendimiento no es positivo", () => {
    expect(calcularCostoPorPorcion(80, 0)).toBe(0);
  });
});

describe("resolverCostosPorPorcion", () => {
  it("resuelve un platillo que usa una sub-receta anidada", () => {
    const recetas: RecetaResolver[] = [
      { id: "salsa-verde", rendimientoCantidad: 2, rendimientoUnidad: "kg" },
      { id: "tinga", rendimientoCantidad: 40, rendimientoUnidad: "porciones" },
    ];

    const lineas: LineaResolver[] = [
      // salsa verde: 1 kg de tomatillo a 20/kg = 20
      {
        recetaId: "salsa-verde",
        ingredienteId: "tomatillo",
        subRecetaId: null,
        cantidadBruta: 1,
        unidad: "kg",
      },
      // tinga: 0.5 kg de salsa verde (costo neto 10/kg) + 2 kg de pollo a 60/kg
      {
        recetaId: "tinga",
        ingredienteId: null,
        subRecetaId: "salsa-verde",
        cantidadBruta: 500,
        unidad: "g",
      },
      {
        recetaId: "tinga",
        ingredienteId: "pollo",
        subRecetaId: null,
        cantidadBruta: 2,
        unidad: "kg",
      },
    ];

    const costosIngredientes = new Map<string, CostoIngredienteResolver>([
      ["tomatillo", { costoNeto: 20, unidadBase: "kg" }],
      ["pollo", { costoNeto: 60, unidadBase: "kg" }],
    ]);

    const resueltos = resolverCostosPorPorcion(recetas, lineas, costosIngredientes);

    // salsa verde: costo total 20, rinde 2kg -> 10/kg
    expect(resueltos.get("salsa-verde")).toBeCloseTo(10);
    // tinga: 0.5kg * 10 + 2kg * 60 = 5 + 120 = 125, entre 40 porciones = 3.125
    expect(resueltos.get("tinga")).toBeCloseTo(3.125);
  });

  it("ignora líneas cuyo insumo no está en el mapa de costos", () => {
    const recetas: RecetaResolver[] = [
      { id: "arroz", rendimientoCantidad: 10, rendimientoUnidad: "porciones" },
    ];
    const lineas: LineaResolver[] = [
      {
        recetaId: "arroz",
        ingredienteId: "insumo-desconocido",
        subRecetaId: null,
        cantidadBruta: 1,
        unidad: "kg",
      },
    ];

    const resueltos = resolverCostosPorPorcion(recetas, lineas, new Map());
    expect(resueltos.get("arroz")).toBe(0);
  });
});
