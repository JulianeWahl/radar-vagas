import { esquemaAcompanhar, esquemaAvisarEmpresa } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoEmpresas } from './servico';

/** Na ordem do arquivo, que é a ordem que a usuária escolheu. */
export function rotaEmpresas(servico: ServicoEmpresas): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await servico.listar());
  });
  // 201 quando entrou agora, 200 quando já estava na lista: clicar de novo não duplica.
  rota.post('/acompanhar', async (req, res) => {
    const resultado = await servico.acompanhar(validar(esquemaAcompanhar, req.body).vagaId);
    res.status(resultado.nova ? 201 : 200).json(resultado);
  });
  // Só muda a preferência guardada em dados/: o radar nunca manda e-mail nem mensagem. O aviso é do navegador.
  rota.put('/avisar', async (req, res) => {
    const { empresa, ligado } = validar(esquemaAvisarEmpresa, req.body);
    res.json(await servico.avisar(empresa, ligado));
  });
  return rota;
}
