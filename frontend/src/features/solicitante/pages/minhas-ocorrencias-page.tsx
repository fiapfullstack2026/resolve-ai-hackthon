import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CartaoLinhaDoTempo } from '../../../shared/ocorrencias/linha-do-tempo';
import { OcorrenciaHero } from '../../../shared/ocorrencias/ocorrencia-hero';
import { codigoDaOcorrencia, linhaDoTempo } from '../../../shared/ocorrencias/ocorrencia.formato';
import type { OcorrenciaResumo, PaginaOcorrencias } from '../../../shared/ocorrencias/ocorrencia.types';
import { OcorrenciasPaginacao } from '../../../shared/ocorrencias/ocorrencias-paginacao';
import { useOcorrencia } from '../../../shared/ocorrencias/use-ocorrencia';
import { buttonClasses } from '../../../shared/ui/button';
import { Carregando, FalhaAoCarregar, Vazio } from '../../../shared/ui/estado-de-carga';
import { AreaAutenticada } from '../../identidade/area-autenticada';
import { useSessao } from '../../identidade/sessao-context';
import { caminhoDoDetalhe, OcorrenciaCard, resumoDaOcorrencia } from '../components/ocorrencia-card';
import { listarMinhasOcorrencias } from '../services/ocorrencias.api';

export const POR_PAGINA = 10;
const NOVA_OCORRENCIA = '/solicitante/ocorrencias/nova';
const ENCERRADAS = new Set<OcorrenciaResumo['status']>(['RESOLVIDA', 'CANCELADA']);

type Estado =
  | { situacao: 'carregando' }
  | { situacao: 'pronta'; pagina: PaginaOcorrencias }
  | { situacao: 'erro' };

/** Página da query string (`?page=`); qualquer valor que não seja inteiro positivo vira 1. */
function paginaDaUrl(valor: string | null) {
  const pagina = Number(valor);
  return Number.isInteger(pagina) && pagina >= 1 ? pagina : 1;
}

/** Andamento da ocorrência em destaque: a Timeline vem do detalhe, que traz o histórico. */
function Andamento({ token, ocorrencia, usuarioId }: { token: string; ocorrencia: OcorrenciaResumo; usuarioId?: string }) {
  const { estado, tentarNovamente } = useOcorrencia(token, ocorrencia.id);
  const titulo = `Andamento do ${codigoDaOcorrencia(ocorrencia.id)}`;

  if (estado.situacao === 'pronta') {
    return <CartaoLinhaDoTempo titulo={titulo} itens={linhaDoTempo(estado.ocorrencia, { usuarioId, resumida: true })} />;
  }
  if (estado.situacao === 'carregando') return <Carregando mensagem="Carregando andamento..." />;
  if (estado.situacao === 'erro') return <FalhaAoCarregar mensagem="Não foi possível carregar o andamento." onTentarNovamente={tentarNovamente} />;
  return null;
}

/** Tela "Minhas ocorrências" do Figma: a ocorrência em andamento mais recente em destaque, as demais em cards e o andamento ao lado. */
export function MinhasOcorrenciasPage() {
  const { sessao } = useSessao();
  const token = sessao?.token ?? '';
  const [parametros, setParametros] = useSearchParams();
  const page = paginaDaUrl(parametros.get('page'));
  const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    setEstado({ situacao: 'carregando' });
    listarMinhasOcorrencias(token, { page, limit: POR_PAGINA })
      .then((pagina) => ativo && setEstado({ situacao: 'pronta', pagina }))
      // Um 401 já encerrou a sessão (`aoReceberNaoAutenticado`); os demais erros podem ser tentados de novo.
      .catch(() => ativo && setEstado({ situacao: 'erro' }));
    return () => {
      ativo = false;
    };
  }, [token, page, tentativa]);

  const irParaPagina = (nova: number) => setParametros(nova === 1 ? {} : { page: String(nova) });

  const pagina = estado.situacao === 'pronta' ? estado.pagina : null;
  // Na primeira página, a ocorrência ainda em andamento mais recente vai para o destaque.
  const destaque = pagina?.page === 1 ? pagina.items.find((item) => !ENCERRADAS.has(item.status)) : undefined;
  const demais = pagina?.items.filter((item) => item !== destaque) ?? [];

  return (
    <AreaAutenticada>
      <section className="mx-auto flex w-full max-w-[1100px] flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] font-extrabold leading-tight text-ink">Minhas ocorrências</h1>
            <p className="text-sm font-normal text-muted">Acompanhe o que você registrou e o que acontece em seguida.</p>
          </div>
          <Link to={NOVA_OCORRENCIA} className={buttonClasses('primary')}>Registrar ocorrência</Link>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]" aria-busy={estado.situacao === 'carregando'}>
          <div className="flex flex-col gap-[18px]">
            {estado.situacao === 'carregando' && <Carregando mensagem="Carregando suas ocorrências..." />}

            {estado.situacao === 'erro' && (
              <FalhaAoCarregar
                mensagem="Não foi possível carregar suas ocorrências."
                onTentarNovamente={() => setTentativa((valor) => valor + 1)}
              />
            )}

            {pagina && pagina.total === 0 && (
              <Vazio
                titulo="Você ainda não registrou ocorrências"
                acao={<Link to={NOVA_OCORRENCIA} className={buttonClasses('outline')}>Registrar a primeira</Link>}
              >
                Quando algo precisar de atenção no condomínio, registre aqui e acompanhe cada etapa.
              </Vazio>
            )}

            {pagina && pagina.total > 0 && pagina.items.length === 0 && (
              <Vazio
                titulo="Nada nesta página"
                acao={<Link to="/solicitante" className={buttonClasses('outline')}>Ir para a primeira página</Link>}
              >
                Esta página não tem ocorrências.
              </Vazio>
            )}

            {destaque && (
              <OcorrenciaHero
                ocorrencia={destaque}
                info={resumoDaOcorrencia(destaque)}
                acao={(
                  <Link to={caminhoDoDetalhe(destaque.id)} aria-describedby={`ocorrencia-${destaque.id}`} className={buttonClasses('inverse')}>
                    Ver detalhes
                  </Link>
                )}
              />
            )}

            {demais.length > 0 && (
              <div className="flex flex-col gap-[18px]">
                {demais.map((ocorrencia) => <OcorrenciaCard key={ocorrencia.id} ocorrencia={ocorrencia} />)}
              </div>
            )}

            {pagina && pagina.total > 0 && (
              <OcorrenciasPaginacao page={pagina.page} limit={pagina.limit} total={pagina.total} onChange={irParaPagina} />
            )}
          </div>

          {destaque && <Andamento token={token} ocorrencia={destaque} usuarioId={sessao?.usuario.id} />}
        </div>
      </section>
    </AreaAutenticada>
  );
}
