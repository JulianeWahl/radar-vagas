/** Dias de calendário entre as duas datas, no fuso da máquina: o que a usuária vê como "ontem". */
export function diasDesde(data: Date, hoje: Date): number {
  const dia = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((dia(hoje) - dia(data)) / 86_400_000));
}

/** Meia-noite de N dias atrás. */
export function inicioDoDia(diasAtras: number, hoje = new Date()): Date {
  const dia = new Date(hoje);
  dia.setHours(0, 0, 0, 0);
  dia.setDate(dia.getDate() - diasAtras);
  return dia;
}
