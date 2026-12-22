type Props = {
  /** O que está carregando, para o leitor de tela: "Carregando as vagas...". */
  rotulo: string;
  forma?: 'cartoes' | 'linhas';
  quantidade?: number;
};

const Bloco = ({ className }: { className: string }) => <div className={`rounded-campo bg-superficie-suave ${className}`} />;

/**
 * Silhueta do conteúdo enquanto ele chega, para a tela não pular quando os dados aparecem.
 * Só o rótulo é lido; os blocos são aria-hidden. O pulso para com "reduzir movimento".
 */
export function Esqueleto({ rotulo, forma = 'cartoes', quantidade = 3 }: Props) {
  const itens = Array.from({ length: quantidade }, (_, i) => i);
  return (
    <div>
      <p className="sr-only">{rotulo}</p>
      <div aria-hidden="true" className="grid animate-pulse gap-5">
        {forma === 'linhas'
          ? itens.map((i) => <Bloco key={i} className={`h-4 ${i % 3 === 2 ? 'w-2/3' : 'w-full'}`} />)
          : itens.map((i) => (
              <div key={i} className="rounded-cartao border border-borda bg-superficie p-5">
                <div className="flex justify-between gap-4">
                  <div className="grid min-w-0 flex-1 gap-2.5">
                    <Bloco className="h-6 w-2/3" />
                    <Bloco className="h-4 w-1/3" />
                    <Bloco className="h-4 w-1/2" />
                  </div>
                  <div className="size-16 shrink-0 rounded-pilula border-[5px] border-superficie-suave" />
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Bloco className="h-6 w-28" />
                  <Bloco className="h-6 w-24" />
                  <Bloco className="h-6 w-32" />
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}
