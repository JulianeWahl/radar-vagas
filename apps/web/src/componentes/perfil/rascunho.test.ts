import { esquemaPerfil } from '@radar/contratos';
import { expect, it } from 'vitest';
import { agruparErros, novaBusca, novaHabilidade, paraPerfil, paraRascunho, PERFIL_VAZIO } from './rascunho';

const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: 1,
  cidadesProximas: ['Recife', 'Olinda'],
  habilidades: [
    { nome: 'React', sinonimos: ['ReactJS'], grupo: 'principal', foco: true },
    { nome: 'Git', grupo: 'complementar' },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'basico' }],
  experiencias: [{ tipo: 'curso', nome: 'Curso', habilidades: ['React', 'Git'] }],
});

it('ida e volta não muda o perfil', () => {
  expect(esquemaPerfil.parse(paraPerfil(paraRascunho(perfil)))).toEqual(perfil);
});

it('renomear ou remover uma habilidade atualiza as experiências', () => {
  const rascunho = paraRascunho(perfil);
  const [react] = rascunho.habilidades;
  if (!react) throw new Error('sem habilidade');
  const mudado = paraPerfil({ ...rascunho, habilidades: [{ ...react, nome: 'React.js ' }] });
  expect(mudado.experiencias[0]?.habilidades).toEqual(['React.js']);
  expect(esquemaPerfil.safeParse(mudado).success).toBe(true);
});

it('mostra cada erro no campo certo', () => {
  const rascunho = paraRascunho({ ...PERFIL_VAZIO, email: 'ana' });
  const invalido = { ...rascunho, habilidades: [{ ...novaHabilidade(), sinonimos: `ok, ${'a'.repeat(101)}` }] };
  const problemas = esquemaPerfil.safeParse(paraPerfil(invalido)).error?.issues ?? [];
  expect(Object.keys(agruparErros(problemas))).toEqual(['nome', 'email', 'habilidades.0.nome', 'habilidades.0.sinonimos']);
});

it('buscas rápidas: sem mexer, continua nas padrão; mudada, grava a lista', () => {
  const rascunho = paraRascunho(perfil);
  expect(rascunho.buscasRapidas.length).toBeGreaterThan(0);
  expect(paraPerfil(rascunho).buscasRapidas).toBeNull();
  const busca = { ...novaBusca(), nome: 'Vue júnior', termos: 'vue' };
  expect(paraPerfil({ ...rascunho, buscasRapidas: [busca] }).buscasRapidas).toEqual([{ nome: 'Vue júnior', site: 'linkedin_vagas', termos: 'vue' }]);
  expect(paraPerfil({ ...rascunho, buscasRapidas: [] }).buscasRapidas).toEqual([]);
});
