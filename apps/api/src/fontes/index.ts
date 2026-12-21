import type { FonteDeVagas } from './fonte';
import { criarFonteGitHub } from './github';
import { fonteVelrino } from './velrino';

// Para incluir uma fonte: crie o arquivo dela nesta pasta e acrescente uma linha aqui.
export const fontes: FonteDeVagas[] = [
  criarFonteGitHub('frontendbr', 'frontendbr/vagas'),
  criarFonteGitHub('backend-br', 'backend-br/vagas'),
  criarFonteGitHub('pydevbr', 'pydevbr/vagas'),
  fonteVelrino,
];
