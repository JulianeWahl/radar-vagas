import type { Perfil, PerfilSalvo } from '@radar/contratos';
import type { AvaliarVagas } from '../avaliacao/servico';
import type { RepositorioPerfil } from './repositorio';

export type ServicoPerfil = {
  ler(): Promise<Perfil | null>;
  salvar(perfil: Perfil): Promise<PerfilSalvo>;
};

export function criarServicoPerfil(repositorio: RepositorioPerfil, avaliar: AvaliarVagas): ServicoPerfil {
  return {
    ler: () => repositorio.ler(),
    async salvar(perfil) {
      await repositorio.salvar(perfil);
      return { perfil, notasMudadas: (await avaliar()) ?? 0 };
    },
  };
}
