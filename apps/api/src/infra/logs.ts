export function registrarErro(contexto: string, erro: unknown): void {
  console.error(`[${new Date().toISOString()}] ${contexto}:`, erro);
}
