import { QUADROS_GREENHOUSE } from '@radar/contratos';
import type { FonteDeVagas } from './fonte';
import { criarFonteGitHub } from './github';
import { criarFonteGreenhouse } from './greenhouse';
import { fonteProgramaThor } from './programathor';
import { fonteVelrino } from './velrino';

// Para incluir uma fonte: crie o arquivo dela nesta pasta e acrescente uma linha aqui.
export const fontes: FonteDeVagas[] = [
  criarFonteGitHub('frontendbr', 'frontendbr/vagas'),
  criarFonteGitHub('backend-br', 'backend-br/vagas'),
  criarFonteGitHub('pydevbr', 'pydevbr/vagas'),
  criarFonteGitHub('react-brasil', 'react-brasil/vagas'),
  fonteVelrino,
  fonteProgramaThor,
  // Um quadro do Greenhouse por empresa confirmada: a lista fica em packages/contratos/src/greenhouse.ts.
  ...QUADROS_GREENHOUSE.map(({ quadro, empresa }) => criarFonteGreenhouse(quadro, empresa)),
];
