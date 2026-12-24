import { esquemaPerfil } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { detectarNiveis } from './classificacao';
import { anosPedidos, idiomaDoTexto, lerPais, lerSalario, lerVisto, pedeAvancado, separarFrases } from './leitura';
import { avaliarVaga, cidadeDeInteresse, type VagaParaNota } from './nota';
import { PESOS, somaDosBonusMaximos } from './pesos';
import { detectarTecnologias } from './tecnologias';

const juliane = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: 1,
  cursoConcluido: true,
  cidadesProximas: ['Recife'],
  habilidades: [
    { nome: 'React', sinonimos: [], grupo: 'principal', foco: true },
    { nome: 'Node.js', sinonimos: [], grupo: 'principal', foco: false },
    { nome: 'Git', sinonimos: [], grupo: 'complementar', foco: false },
    { nome: 'Python', sinonimos: [], grupo: 'complementar', foco: false },
    { nome: 'Java', sinonimos: [], grupo: 'basica', foco: false },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'intermediario' }],
});

function avaliar(vaga: Partial<VagaParaNota>, perfil = juliane) {
  const padrao = { descricao: 'Vaga para trabalhar com a equipe.', local: null, modelo: null, niveis: [], tags: [], resumida: false, idade: null };
  return avaliarVaga({ titulo: 'Desenvolvedor', colada: false, ...padrao, ...vaga }, perfil);
}
const pontos = (vaga: Partial<VagaParaNota>, texto: string, perfil = juliane) =>
  avaliar(vaga, perfil).motivos.find((m) => m.texto.includes(texto))?.pontos;

describe('nota', () => {
  it('é alta para júnior remoto com as tecnologias do perfil', () => {
    const { nota, motivos } = avaliar({
      titulo: 'Dev React Júnior',
      niveis: ['junior'],
      modelo: 'remoto',
      descricao: 'Vaga para trabalhar com React, Node.js e Git.',
    });
    expect(motivos).toEqual([
      { texto: 'Ponto de partida', pontos: 26 },
      { texto: 'Nível júnior', pontos: 26 },
      { texto: 'Pede React e Node.js, você tem', pontos: 14 },
      { texto: 'Cita Git, que você conhece', pontos: 2 },
      { texto: 'Centrada em React, seu foco', pontos: 9 },
      { texto: 'Remoto e aceita o Brasil', pontos: 9 },
    ]);
    expect(nota).toBe(86);
  });

  it('é sempre a soma dos motivos, entre 0 e 100', () => {
    const ruim = avaliar({ titulo: 'Dev Java', niveis: ['senior'], descricao: 'Pede 9 anos de experiência e inglês fluente.' });
    const soma = ruim.motivos.reduce((t, m) => t + m.pontos, 0);
    expect(soma).toBeLessThan(0);
    expect(ruim.nota).toBe(0);
  });

  it('os bônus máximos somam no máximo 100: nenhuma vaga passa do teto e empata com outra', () => {
    expect(somaDosBonusMaximos()).toBeLessThanOrEqual(100);
  });

  it('só chega a 100 a vaga que ganha todos os bônus, sem precisar do corte', () => {
    const perfeita = avaliar({
      titulo: 'Dev React Júnior',
      niveis: ['junior'],
      modelo: 'remoto',
      descricao: 'Vaga com React, Node.js, Git e Python.',
      idade: { dias: 1, publicada: true },
    });
    const soma = perfeita.motivos.reduce((total, m) => total + m.pontos, 0);
    // O perfil da Juliane tem só duas tecnologias principais: falta uma para o máximo de três.
    expect(soma).toBe(100 - PESOS.tecnologiaPrincipal.cada);
    expect(perfeita.nota).toBe(soma);
  });
});

describe('descarte', () => {
  it.each(['Desenvolvedor Sênior', 'Sr. Software Engineer', 'Tech Lead', 'Staff Engineer', 'Software Engineering Manager', 'Arquiteto de Software'])(
    'descarta cargo alto: %s',
    (titulo) => {
      expect(avaliar({ titulo, niveis: detectarNiveis(titulo) })).toMatchObject({ nota: null, descarte: expect.stringContaining("cargo alto") as string });
    },
  );

  it.each(['Vendedor interno', 'Business Development Representative', 'Sales Engineer', 'Engenheiro Civil'])(
    'descarta outra área: %s',
    (titulo) => expect(avaliar({ titulo }).descarte).toBe('Fora de desenvolvimento'),
  );

  it('mantém o título que também aceita júnior', () => {
    expect(avaliar({ titulo: 'Dev Júnior/Pleno/Sênior', niveis: ['junior', 'pleno', 'senior'] }).descarte).toBeNull();
  });

  it('compara palavras inteiras', () => {
    expect(avaliar({ titulo: 'Junior Salesforce Developer' }).descarte).toBeNull();
    expect(avaliar({ titulo: 'Junior Sales Developer' }).descarte).toBe('Fora de desenvolvimento');
    expect(avaliar({ titulo: 'Analista de Backoffice' }).descarte).toBe('Fora de desenvolvimento');
  });

  it.each([
    ['Programa Trainee', 'Usamos Python no dia a dia.', null],
    ['Programa de Estágio - TI', 'Noções de React.', 'Vaga de estágio'],
    ['Programa Trainee', 'Rotação entre as áreas da empresa.', 'Fora de desenvolvimento'],
    ['Estágio em Marketing', 'Site feito em WordPress.', 'Vaga de estágio'],
    ['Analista de Dados Júnior', 'Usamos Python.', 'Fora de desenvolvimento'],
  ])('%s que diz "%s"', (titulo, descricao, esperado) => {
    expect(avaliar({ titulo, descricao, niveis: detectarNiveis(titulo) }).descarte).toBe(esperado);
  });

  it('na mensagem de pessoa, avisa de golpe antes dos outros avisos', () => {
    const descricao = 'Vaga de desenvolvedor júnior, remoto. Interessados chamem no privado e enviem o CPF.';
    expect(avaliar({ descricao, conferirGolpe: true, resumida: true }).avisos).toEqual([
      expect.stringMatching(/^Pode ser golpe: Pede dados pessoais/),
      expect.stringMatching(/^Pode ser golpe: Pede contato no privado/),
      'Confira inglês e anos de experiência no site',
    ]);
    expect(avaliar({ descricao }).avisos).toEqual([]);
  });

  it('nunca descarta vaga colada pela usuária', () => {
    expect(avaliar({ titulo: 'Dev Sênior', niveis: ['senior'], colada: true }).nota).not.toBeNull();
  });
});

describe('nível', () => {
  it.each(['Software Engineer, Early Career', 'Entry-Level Developer', 'Graduate Developer', 'Dev Trainee'])(
    'trata como inicial: %s',
    (titulo) => expect(pontos({ titulo, niveis: detectarNiveis(titulo) }, 'Nível')).toBe(PESOS.nivelInicial),
  );
  it('vale o nível mais baixo', () => {
    expect(pontos({ niveis: ['pleno', 'senior'] }, 'pleno')).toBe(PESOS.nivelPleno);
  });
});

describe('visto', () => {
  const berlim = { local: 'Berlin', modelo: 'presencial' as const };
  it.each([
    ['Visa sponsorship is not available.', 'Não oferece visto', PESOS.vistoRecusado],
    ['We are unable to provide a work visa.', 'Não oferece visto', PESOS.vistoRecusado],
    ["We don’t sponsor visas.", 'Não oferece visto', PESOS.vistoRecusado],
    ['Não oferecemos visto de trabalho.', 'Não oferece visto', PESOS.vistoRecusado],
    ['We offer visa sponsorship.', 'Oferece visto', 0],
    ['Join our team in Berlin.', 'Visto não informado', PESOS.vistoNaoInformado],
  ])('%s', (descricao, texto, esperado) => {
    expect(pontos({ ...berlim, descricao }, texto)).toBe(esperado);
  });
  it('não aparece em vaga no Brasil', () => {
    expect(pontos({ local: 'Recife', modelo: 'presencial' }, 'isto')).toBeUndefined();
  });
  it('não confunde "visto que" com visto', () => {
    expect(lerVisto(separarFrases('Visto que o time cresceu, abrimos a vaga.'))).toBe('nao_informado');
  });
});

describe('remoto', () => {
  const en = (frase: string) => ({ modelo: 'remoto' as const, descricao: `You will work with the team and our product. ${frase}` });
  it.each([
    ['You must be based in the US.', 'restrito', PESOS.remotoRestrito],
    ['This role is US only.', 'restrito', PESOS.remotoRestrito],
    ['We do not accept candidates from Brazil.', 'restrito', PESOS.remotoRestrito],
    ['We hire across Latin America.', 'aceita o Brasil', PESOS.remotoAceitaBrasil],
    ['Come work with us.', 'confirme', 0],
    ['We help companies worldwide.', 'confirme', 0],
  ])('%s', (frase, texto, esperado) => {
    expect(pontos(en(frase), texto)).toBe(esperado);
  });
});

describe('experiência e idiomas', () => {
  it.each([
    ['Pelo menos 1 a 2 anos de experiência em Python.', 1],
    ['4+ years of Kotlin', 4],
    ['+5 anos de experiência Full-stack', 5],
    ['Com 31 anos de experiência no mercado.', null],
    ['Vesting de 4 anos.', null],
    ['Diferenciais\n- 3 anos de experiência com Go', null],
  ])('anos em "%s"', (texto, esperado) => {
    expect(anosPedidos(separarFrases(texto))).toBe(esperado);
  });

  it.each([
    ['Inglês C1+', 'sim'],
    ['Fluent spoken and written English.', 'sim'],
    ['Leitura de documentação técnica em inglês', 'nao'],
    ['Português fluente, inglês básico', 'nao'],
    ['Inglês avançado será um diferencial.', 'opcional'],
  ])('inglês avançado em "%s"', (texto, esperado) => {
    expect(pedeAvancado(separarFrases(texto), 'ingles')).toBe(esperado);
  });

  it('não desconta anos quando o perfil não informa a experiência', () => {
    const semAnos = { ...juliane, anosExperiencia: null };
    expect(pontos({ descricao: 'Pede 5 anos de experiência.' }, 'não está no perfil', semAnos)).toBe(0);
  });
});

describe('tecnologias', () => {
  it.each([
    ['JavaScript', ['JavaScript']],
    ['React Native', ['React Native']],
    ['reactjs, ReactJS e React.js', ['React']],
    ['raciocínio com ReAct', []],
    ['Back-end Engineer. Net (USD)', ['.NET']],
    ['Full-stack Engineer (Net+React)', ['React', '.NET']],
    ['C# e C++', ['C#', 'C++']],
    ['go to market, internet', []],
  ])('%s', (texto, esperado) => expect(detectarTecnologias(texto)).toEqual(esperado));

  it('ignora tecnologias citadas só no endereço de um link', () => {
    expect(pontos({ descricao: 'Candidate-se: https://exemplo.com/?origem=react' }, 'React')).toBeUndefined();
  });

  it('desconta quando o centro da vaga está fora do perfil', () => {
    expect(pontos({ titulo: 'Dev PHP', descricao: 'Usamos PHP e Git.' }, 'Centrada em PHP')).toBe(PESOS.centradaEm.desconhecida);
    expect(pontos({ titulo: 'Dev React e Angular' }, 'Também pede Angular')).toBe(PESOS.outraTecnologiaDesconhecidaNoTitulo);
  });
});

describe('Analista de Sistemas júnior', () => {
  it.each([
    ['Analista de Sistemas Júnior', 'Usamos Python e SQL.', null],
    ['Analista Jr De Sistemas Corporativos', 'Usamos C# e SQL Server.', null],
    ['ANALISTA SISTEMAS JR', 'Usamos SQL e Windows Server.', 'Fora de desenvolvimento'],
    ['Analista de Sistemas Pleno', 'Usamos Python.', 'Fora de desenvolvimento'],
    ['Analista de Sistemas Júnior - Suporte', 'Usamos Python.', 'Fora de desenvolvimento'],
    ['Analista de Testes Júnior', 'Usamos Python.', 'Fora de desenvolvimento'],
  ])('%s: %s', (titulo, descricao, esperado) => {
    expect(avaliar({ titulo, descricao, niveis: detectarNiveis(titulo) }).descarte).toBe(esperado);
  });
});

describe('centro da vaga', () => {
  it.each([
    ['Dev React', 'Centrada em React, seu foco', PESOS.centradaEm.foco],
    ['Dev Node.js', 'Centrada em Node.js, que você domina', 0],
    ['Dev Python', 'Centrada em Python, complementar', PESOS.centradaEm.complementar],
    ['Dev Java', 'Centrada em Java, básica', PESOS.centradaEm.basica],
    ['Dev Python / React', 'Centrada em React, seu foco', PESOS.centradaEm.foco],
  ])('%s', (titulo, texto, esperado) => expect(pontos({ titulo }, texto)).toBe(esperado));

  it('sem título nem etiquetas, usa a mais citada na descrição', () => {
    expect(pontos({ descricao: 'Usamos Java. Nosso time de Java usa React às vezes.' }, 'Centrada em Java')).toBe(PESOS.centradaEm.basica);
  });
});

describe('estágio, pleno de entrada e curso', () => {
  it('descarta a vaga só de estágio, mas "estágio ou júnior" vale pelo júnior', () => {
    expect(avaliar({ titulo: 'Estágio em Desenvolvimento Web', niveis: ['estagio'] }).descarte).toBe('Vaga de estágio');
    expect(pontos({ titulo: 'Estágio ou Dev Júnior', niveis: ['estagio', 'junior'] }, 'Nível')).toBe(PESOS.nivelInicial);
  });

  it('na vaga de estágio que você colou, não descarta, mas desconta', () => {
    const colada = avaliar({ titulo: 'Estágio em Desenvolvimento Web', niveis: ['estagio'], colada: true });
    expect(colada.descarte).toBeNull();
    expect(colada.motivos).toContainEqual({ texto: 'Estágio: fora do que você procura', pontos: PESOS.nivelEstagio });
  });

  it.each([
    ['Desenvolvedor Pleno I', PESOS.nivelPlenoDeEntrada],
    ['Dev Front-end Pl 1', PESOS.nivelPlenoDeEntrada],
    ['Desenvolvedora Pleno', PESOS.nivelPleno],
    ['Desenvolvedor Pleno II', PESOS.nivelPleno],
  ])('%s', (titulo, esperado) => {
    expect(avaliar({ titulo, niveis: ['pleno'] }).motivos.find((m) => /[Pp]leno/.test(m.texto))?.pontos).toBe(esperado);
  });

  it('pleno de entrada dito só na descrição também vale', () => {
    expect(pontos({ niveis: ['pleno'], descricao: 'Vaga de pleno de entrada para quem tem 2 anos.' }, 'Pleno de entrada')).toBe(
      PESOS.nivelPlenoDeEntrada,
    );
  });

  it.each([
    ['Graduação em curso em Computação.', true],
    ['Related degree in progress, basic SQL.', true],
    ['Currently enrolled in IT or a related degree.', true],
    ['Current related degree in its final two years.', true],
    ['Related degree in progress or completed.', false],
    ['No specific degree is required.', false],
  ])('lê curso em andamento em "%s"', (texto, avisa) => {
    expect(avaliar({ niveis: ['junior'], descricao: texto }).avisos.includes('Cita curso em andamento: confira se aceita formados')).toBe(avisa);
  });
  it('no júnior só avisa', () => {
    const { motivos, avisos } = avaliar({ niveis: ['junior'], descricao: '- Cursando graduação em TI.' });
    expect(motivos.some((m) => m.texto.includes('matrícula'))).toBe(false);
    expect(avisos).toEqual(['Cita curso em andamento: confira se aceita formados']);
  });
});

describe('anúncio em outro idioma', () => {
  const ALEMAO = 'Wir suchen eine Person für unser Team. Du arbeitest mit React und Node.js, die Arbeit ist remote.';
  const ESPANHOL = 'Buscamos una persona para el equipo. Trabajarás con React y los servicios del cliente, con años de práctica.';

  it.each([
    [ALEMAO, 'alemão'],
    [ESPANHOL, 'espanhol'],
    ['Nous cherchons une personne pour notre équipe. Vous travaillerez avec React et le produit, dans une équipe sur place.', 'francês'],
    ['Você vai trabalhar com a nossa equipe de produto, com React e Node.js, em uma empresa que não para.', 'português'],
    ['You will work with the team and our clients, with React and Node.js, for a product we love.', 'inglês'],
    ['React Node.js', null],
  ])('reconhece o idioma: %s', (texto, esperado) => {
    expect(idiomaDoTexto(texto)).toBe(esperado);
  });

  it('tira pontos e explica o motivo', () => {
    expect(pontos({ descricao: ALEMAO }, 'Anúncio em')).toBe(PESOS.anuncioEmOutroIdioma);
    expect(avaliar({ descricao: ESPANHOL }).motivos).toContainEqual({ texto: 'Anúncio em espanhol: provavelmente exige o idioma', pontos: PESOS.anuncioEmOutroIdioma });
  });

  it('não tira de novo quando já pede alemão avançado', () => {
    const motivos = avaliar({ descricao: `${ALEMAO} Du sprichst fließend Deutsch.` }).motivos.map((m) => m.texto);
    expect(motivos).toContain('Pede alemão avançado');
    expect(motivos.some((m) => m.startsWith('Anúncio em'))).toBe(false);
  });

  it('não tira de quem tem o idioma, nem de resumo', () => {
    const fluente = { ...juliane, idiomas: [{ nome: 'Espanhol', nivel: 'fluente' as const }] };
    expect(pontos({ descricao: ESPANHOL }, 'Anúncio em', fluente)).toBe(0);
    expect(pontos({ descricao: ESPANHOL, resumida: true }, 'Anúncio em')).toBeUndefined();
  });
});

describe('idade da vaga', () => {
  it.each([
    [0, true, 'Publicada hoje', 5],
    [7, true, 'Publicada há 7 dias', 5],
    [8, true, 'Publicada há 8 dias', 0],
    [30, false, 'No radar há 30 dias', 0],
    [31, true, 'Publicada há 31 dias', PESOS.idade.acima30Dias],
    [75, true, 'Publicada há 75 dias', PESOS.idade.acima30Dias],
  ])('%i dias', (dias, publicada, texto, esperado) => {
    expect(avaliar({ idade: { dias, publicada } }).motivos.at(-1)).toEqual({ texto, pontos: esperado });
  });

  it('não conta na vaga colada', () => {
    expect(avaliar({ idade: null }).motivos.some((m) => /Publicada|No radar/.test(m.texto))).toBe(false);
  });
});

describe('avisos não mudam a nota', () => {
  it.each([
    [{ resumida: true }, ['Confira inglês e anos de experiência no site']],
    [{ titulo: 'Dev, PWD' }, ['Vaga afirmativa para pessoas com deficiência']],
    [{ titulo: 'Dev, People with Disabilities' }, ['Vaga afirmativa para pessoas com deficiência']],
    [{ descricao: 'Only candidates who self-identify as female will be evaluated.' }, ['Vaga afirmativa para mulheres']],
    [{ descricao: 'Vagas abertas para pessoas com deficiência.' }, []],
    [{ modelo: 'presencial' as const, local: 'São Paulo' }, ['Exige mudança e não informa o salário']],
    [{ modelo: 'hibrido' as const, local: 'São Paulo', descricao: 'Salário: R$ 4.000 a R$ 5.500' }, ['Exige mudança. Salário: R$ 4.000 a R$ 5.500']],
    [{ modelo: 'hibrido' as const }, ['Pode exigir mudança e não informa o salário']],
    [{ modelo: 'presencial' as const, local: 'Recife' }, []],
    [{ modelo: 'remoto' as const, local: 'São Paulo' }, []],
  ])('%o', (vaga, esperado) => {
    const { nota, avisos } = avaliar(vaga);
    expect(avisos).toEqual(esperado);
    expect(nota).toBe(avaliar({ ...vaga, titulo: 'Desenvolvedor', local: null, descricao: 'Vaga para trabalhar com a equipe.' }).nota);
  });
});

describe('lerSalario', () => {
  it.each([
    ['Faixa salarial\n\nR$ 3.500,00 - R$ 4.200,00 por mês', 'R$ 3.500,00 - R$ 4.200,00 por mês'],
    ['- $5,000 to $8,000 USD a month in Latin America', '$5,000 to $8,000 USD a month'],
    ['Bolsa auxílio de R$ 1.500', 'R$ 1.500'],
    ['Vale refeição de R$ 800 por mês', null],
    ['Captamos R$ 30 milhões em investimento', null],
    ['Salário a combinar', null],
    ['PicPay flexível de aproximadamente R$ 800', null],
    ['Piloto de 7 dias (US$ 1.000)\nPJ: US$ 3.000–5.000/mês', 'US$ 3.000–5.000/mês'],
    ['Compensation\nBRL 72.50 per hour of services', 'BRL 72.50 per hour'],
    ['Learning budget of USD 2,000 per year is a benefit, not salary.', null],
    ['We raised a $12M Series A', null],
  ])('%s', (texto, esperado) => expect(lerSalario(texto)).toBe(esperado));
});

it('lerPais usa o local e, sem ele, o idioma', () => {
  expect(lerPais({ local: 'Cidade do México, México', descricao: '' })).toBe('México');
  expect(lerPais({ local: null, descricao: 'Vaga para trabalhar com a equipe de produto' })).toBe('Brasil');
  expect(lerPais({ local: 'Joinville/SC', descricao: 'You will work with the team' })).toBe('Brasil');
  expect(lerPais({ local: null, descricao: 'You will work with the team' })).toBeNull();
});

describe('vaga afirmativa', () => {
  const mulher = { ...juliane, gruposAfirmativos: ['mulheres' as const] };
  const ETIQUETA = 'Vaga afirmativa para mulheres, você se encaixa';

  it.each([
    'Esta é uma vaga afirmativa para mulheres.',
    'Vaga exclusiva para mulheres.',
    'Processo aberto para mulheres cis e trans.',
    'This position is women only.',
    'A junior role for women in tech.',
    'Only candidates who self-identify as female will be evaluated.',
  ])('reconhece: %s', (descricao) => {
    expect(avaliar({ descricao }, mulher).afirmativaParaVoce).toBe(ETIQUETA);
  });

  it('com o grupo marcado, ganha a etiqueta, sai o aviso e a nota não muda', () => {
    const descricao = 'Vaga afirmativa para mulheres.';
    const marcada = avaliar({ descricao }, mulher);
    const semMarcar = avaliar({ descricao });
    expect(marcada.afirmativaParaVoce).toBe(ETIQUETA);
    expect(marcada.avisos).toEqual([]);
    expect(marcada.nota).toBe(semMarcar.nota);
    expect(marcada.motivos).toEqual(semMarcar.motivos);
  });

  it('grupo que você não marcou continua só no aviso', () => {
    const vaga = avaliar({ descricao: 'Vaga exclusiva para pessoas negras.' }, mulher);
    expect(vaga.afirmativaParaVoce).toBeNull();
    expect(vaga.avisos).toEqual(['Vaga afirmativa para pessoas negras']);
  });

  it('vaga só aberta também para mulheres não conta', () => {
    expect(avaliar({ descricao: 'Incentivamos a candidatura de mulheres.' }, mulher).afirmativaParaVoce).toBeNull();
  });

  it('a soma máxima continua até 100', () => {
    expect(somaDosBonusMaximos()).toBeLessThanOrEqual(100);
  });
});

describe('cidades de interesse para híbrido e presencial', () => {
  it('a lista começa com Curitiba e a região', () => {
    expect(juliane.cidadesDeInteresse).toEqual(['Curitiba', 'Canoinhas', 'Três Barras', 'Mafra', 'Porto União', 'União da Vitória']);
  });

  it('híbrido ou presencial numa cidade de interesse ganha bônus, com o motivo escrito', () => {
    expect(avaliar({ modelo: 'hibrido', local: 'Curitiba, PR' }).motivos).toContainEqual({
      texto: 'Híbrido em Curitiba, cidade de interesse',
      pontos: PESOS.cidadeDeInteresse,
    });
    expect(pontos({ modelo: 'presencial', local: 'Tres Barras - SC' }, 'Presencial em Três Barras, cidade de interesse')).toBe(PESOS.cidadeDeInteresse);
  });

  it('presencial em outra cidade, sem modelo ou remoto não mudam', () => {
    expect(pontos({ modelo: 'presencial', local: 'São Paulo' }, 'Presencial em São Paulo')).toBe(0);
    expect(pontos({ modelo: null, local: 'Curitiba' }, 'cidade de interesse')).toBeUndefined();
    expect(pontos({ modelo: 'remoto', local: 'Curitiba' }, 'cidade de interesse')).toBeUndefined();
  });

  it('casa a palavra inteira, sem acento nem maiúscula', () => {
    expect(cidadeDeInteresse('UNIÃO DA VITÓRIA/PR', ['União da Vitória'])).toBe('União da Vitória');
    expect(cidadeDeInteresse('Mafra, SC', ['Mafra'])).toBe('Mafra');
    expect(cidadeDeInteresse('Mafrense', ['Mafra'])).toBeNull();
    expect(cidadeDeInteresse(null, ['Curitiba'])).toBeNull();
    expect(cidadeDeInteresse('Curitiba', ['  '])).toBeNull();
  });
});
