const formateadorMoneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

export function formatearMoneda(monto: number): string {
  return formateadorMoneda.format(monto);
}

export function formatearPorcentaje(decimal: number): string {
  return `${(decimal * 100).toFixed(1)}%`;
}

const formateadorRelativo = new Intl.RelativeTimeFormat("es-MX", {
  numeric: "auto",
});

export function formatearFechaRelativa(fechaIso: string): string {
  const diffMs = new Date(fechaIso).getTime() - Date.now();
  const diffMin = Math.round(diffMs / 60_000);

  if (Math.abs(diffMin) < 60) {
    return formateadorRelativo.format(diffMin, "minute");
  }

  const diffHoras = Math.round(diffMin / 60);
  if (Math.abs(diffHoras) < 24) {
    return formateadorRelativo.format(diffHoras, "hour");
  }

  const diffDias = Math.round(diffHoras / 24);
  return formateadorRelativo.format(diffDias, "day");
}
