import { Router } from 'express';
import { z } from 'zod';
import { registrarErro } from '../../infra/logs';
import type { ServicoGmail } from './servico';

// O Google manda estes campos na volta. Qualquer outra coisa é ignorada.
const esquemaRetorno = z.object({
  code: z.string().max(2048).optional(),
  state: z.string().max(256).optional(),
  error: z.string().max(256).optional(),
});

/** Conectar e retorno são navegações do navegador, não chamadas do site: respondem com redirecionamento. */
export function rotaGmail(servico: ServicoGmail): Router {
  const rota = Router();
  const voltarParaSistema = (resultado: string) => `/sistema?gmail=${resultado}`;

  rota.get('/', async (_req, res) => {
    res.json(await servico.situacao());
  });

  rota.get('/conectar', async (_req, res) => {
    const destino = await servico.iniciar();
    res.redirect('url' in destino ? destino.url : voltarParaSistema(destino.falha));
  });

  rota.get('/retorno', async (req, res) => {
    const retorno = esquemaRetorno.safeParse(req.query);
    if (!retorno.success) {
      res.redirect(voltarParaSistema('pedido_invalido'));
      return;
    }
    try {
      res.redirect(voltarParaSistema(await servico.concluir(retorno.data)));
    } catch (erro) {
      // O erro nunca leva o código nem o token: o cliente do Google só guarda tipo e status.
      registrarErro('Não foi possível concluir a conexão com o Gmail', erro);
      res.redirect(voltarParaSistema('falha'));
    }
  });

  rota.delete('/', async (_req, res) => {
    res.json(await servico.desconectar());
  });

  return rota;
}
