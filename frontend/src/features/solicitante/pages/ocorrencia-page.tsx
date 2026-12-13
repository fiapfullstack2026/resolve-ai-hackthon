import { Link, useParams } from 'react-router-dom';
import { Comentarios } from '../../../shared/ocorrencias/comentarios';
import { ImagemProtegida } from '../../../shared/ocorrencias/imagem-protegida';
import { CartaoLinhaDoTempo } from '../../../shared/ocorrencias/linha-do-tempo';
import { OcorrenciaHero } from '../../../shared/ocorrencias/ocorrencia-hero';
import { codigoDaOcorrencia, dataCompleta, linhaDoTempo } from '../../../shared/ocorrencias/ocorrencia.formato';
import { useOcorrencia } from '../../../shared/ocorrencias/use-ocorrencia';
import { buttonClasses } from '../../../shared/ui/button';
import { Carregando, FalhaAoCarregar, Vazio } from '../../../shared/ui/estado-de-carga';
import { AreaAutenticada } from '../../identidade/area-autenticada';
import { useSessao } from '../../identidade/sessao-context';

const MINHAS = '/solicitante';

/** Tela "Detalhe (solicitante)" do Figma: destaque com status e prioridade, imagem, comentários e histórico. */
export function OcorrenciaPage() {
  const { id = '' } = useParams();
  const { sessao } = useSessao();
  const token = sessao?.token ?? '';
  const usuarioId = sessao?.usuario.id;
  const { estado, tentarNovamente } = useOcorrencia(token, id);

  return (
    <AreaAutenticada>
      <section className="mx-auto flex w-full max-w-[1100px] flex-col gap-3">
        <header className="space-y-1">
          <h1 className="text-[28px] font-extrabold leading-tight text-ink">Ocorrência {codigoDaOcorrencia(id)}</h1>
          <Link to={MINHAS} className="text-sm font-normal text-muted underline-offset-4 hover:text-brand hover:underline">
            <span aria-hidden="true">‹ </span>Voltar para minhas ocorrências
          </Link>
        </header>

        {estado.situacao === 'carregando' && <Carregando mensagem="Carregando a ocorrência..." />}

        {estado.situacao === 'erro' && <FalhaAoCarregar mensagem={estado.mensagem} onTentarNovamente={tentarNovamente} />}

        {estado.situacao === 'nao-encontrada' && (
          <Vazio
            titulo="Ocorrência não encontrada"
            acao={<Link to={MINHAS} className={buttonClasses('outline')}>Ver minhas ocorrências</Link>}
          >
            Ela não existe ou não está entre as ocorrências que você registrou.
          </Vazio>
        )}

        {estado.situacao === 'pronta' && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex flex-col gap-[18px]">
              <OcorrenciaHero
                ocorrencia={estado.ocorrencia}
                comDescricao
                info={(
                  <>
                    <p>{estado.ocorrencia.categoria} · {estado.ocorrencia.localizacao}</p>
                    <p>Aberta em {dataCompleta(estado.ocorrencia.createdAt)}</p>
                  </>
                )}
              />

              <section aria-labelledby="imagem" className="flex flex-col rounded-card border border-line bg-white px-[27px] py-[25px]">
                <h2 id="imagem" className="pb-[14px] text-[19px] font-extrabold leading-normal text-ink">Imagem</h2>
                <ImagemProtegida
                  token={token}
                  imagemUrl={estado.ocorrencia.imagemUrl}
                  alt={`Imagem enviada na ocorrência ${estado.ocorrencia.titulo}`}
                />
              </section>

              {estado.ocorrencia.solucao && (
                <section aria-labelledby="solucao" className="flex flex-col rounded-card border border-line bg-white px-[27px] py-[25px]">
                  <h2 id="solucao" className="pb-[14px] text-[19px] font-extrabold leading-normal text-ink">Solução aplicada</h2>
                  <p className="whitespace-pre-line text-base leading-normal text-ink [overflow-wrap:anywhere]">{estado.ocorrencia.solucao}</p>
                </section>
              )}

              <Comentarios ocorrencia={estado.ocorrencia} usuarioId={usuarioId} />
            </div>

            <CartaoLinhaDoTempo titulo="Histórico" itens={linhaDoTempo(estado.ocorrencia, { usuarioId })} />
          </div>
        )}
      </section>
    </AreaAutenticada>
  );
}
