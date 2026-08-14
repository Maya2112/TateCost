import { describe, expect, it } from "vitest";
import { calcularCostoNeto } from "./costeo";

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
