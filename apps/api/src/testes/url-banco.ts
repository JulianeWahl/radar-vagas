import { carregarConfig } from '../infra/config';

// Banco separado: os testes apagam tabelas e nunca podem tocar nas vagas reais.
export function urlBancoDeTeste(): string {
  const url = new URL(carregarConfig().urlBanco);
  url.pathname += '_teste';
  return url.toString();
}
