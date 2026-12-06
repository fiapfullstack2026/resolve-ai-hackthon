import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ApiError } from '../../../shared/core/api';
import { Button, buttonClasses } from '../../../shared/ui/button';
import { Note } from '../../../shared/ui/note';
import { SelectField } from '../../../shared/ui/select-field';
import { TextAreaField } from '../../../shared/ui/text-area-field';
import { TextField } from '../../../shared/ui/text-field';
import { AreaAutenticada } from '../../identidade/area-autenticada';
import { useSessao } from '../../identidade/sessao-context';
import { FileDropzone } from '../components/file-dropzone';
import { ProximosPassos } from '../components/proximos-passos';
import {
  CATEGORIAS, type NovaOcorrenciaForm, novaOcorrenciaSchema, TIPOS_DE_IMAGEM,
} from '../nova-ocorrencia.schema';
import { abrirOcorrencia, type Ocorrencia } from '../services/ocorrencias.api';

const VAZIO: NovaOcorrenciaForm = { titulo: '', categoria: '', localizacao: '', descricao: '', imagem: null };

function mensagemDeErro(error: unknown) {
  if (error instanceof ApiError && error.status === 400) {
    return 'Não foi possível registrar a ocorrência. Confira os campos e use uma imagem JPEG, PNG ou WebP de até 5 MB.';
  }
  if (error instanceof ApiError && error.status === 403) {
    return 'Sua conta não está vinculada a um condomínio. Fale com a administração para registrar ocorrências.';
  }
  return error instanceof ApiError ? error.message : 'Não foi possível registrar a ocorrência. Tente novamente.';
}

/** Tela "Nova ocorrência" do Figma: formulário com imagem e, ao lado, as próximas etapas. */
export function NovaOcorrenciaPage() {
  const { sessao } = useSessao();
  const [criada, setCriada] = useState<Ocorrencia | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const sucessoRef = useRef<HTMLHeadingElement>(null);

  const {
    register, control, handleSubmit, reset, formState: { errors, isSubmitting },
  } = useForm<NovaOcorrenciaForm>({
    resolver: zodResolver(novaOcorrenciaSchema),
    defaultValues: VAZIO,
  });

  useEffect(() => {
    if (criada) sucessoRef.current?.focus();
  }, [criada]);

  const onSubmit = handleSubmit(async ({ imagem, ...campos }) => {
    // O schema já exigiu a imagem; a checagem só estreita o tipo (o resolver 3.x não separa entrada e saída).
    if (!imagem) return;
    setErroGeral(null);
    try {
      setCriada(await abrirOcorrencia(sessao?.token ?? '', { ...campos, imagem }));
    } catch (error) {
      setErroGeral(mensagemDeErro(error));
    }
  });

  function registrarOutra() {
    reset(VAZIO);
    setCriada(null);
  }

  return (
    <AreaAutenticada>
      <section className="mx-auto flex w-full max-w-[1100px] flex-col gap-3">
        <header className="space-y-1">
          <h1 className="text-[28px] font-extrabold leading-tight text-ink">Nova ocorrência</h1>
          <p className="text-sm font-normal text-muted">Conte o que aconteceu e onde.</p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {criada ? (
            <div className="flex flex-col gap-4 rounded-card border border-line bg-white p-7">
              <h2 ref={sucessoRef} tabIndex={-1} className="text-[27px] font-extrabold leading-normal text-ink outline-none">
                Ocorrência registrada!
              </h2>
              <Note role="status">
                <strong>{criada.titulo}</strong> foi registrada com o código <strong>#{criada.id.slice(-6)}</strong> e
                {' '}está <strong>Aberta</strong>. O gestor vai avaliar e definir a prioridade.
              </Note>
              <div className="flex flex-wrap justify-end gap-3">
                <Button variant="outline" onClick={registrarOutra}>Registrar outra</Button>
                <Link to="/solicitante" className={buttonClasses('primary')}>Ir para minhas ocorrências</Link>
              </div>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={onSubmit}
              aria-label="Registrar ocorrência"
              className="flex flex-col gap-[15px] rounded-card border border-line bg-white p-7"
            >
              <TextField
                label="Título"
                placeholder="Ex.: Lâmpada queimada na garagem"
                error={errors.titulo?.message}
                {...register('titulo')}
              />
              <div className="flex flex-col gap-[15px] sm:flex-row sm:gap-[18px]">
                <SelectField
                  label="Categoria"
                  placeholder="Escolha uma categoria"
                  options={CATEGORIAS}
                  error={errors.categoria?.message}
                  {...register('categoria')}
                />
                <TextField
                  label="Localização"
                  placeholder="Ex.: Garagem, subsolo 1"
                  error={errors.localizacao?.message}
                  {...register('localizacao')}
                />
              </div>
              <TextAreaField
                label="Descrição"
                placeholder="Conte o que aconteceu, desde quando e o que você observou."
                error={errors.descricao?.message}
                {...register('descricao')}
              />
              <Controller
                control={control}
                name="imagem"
                render={({ field }) => (
                  <FileDropzone
                    label="Imagem"
                    accept={TIPOS_DE_IMAGEM.join(',')}
                    hint="JPEG, PNG ou WebP, até 5 MB."
                    error={errors.imagem?.message}
                    value={field.value ?? null}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                )}
              />

              {erroGeral && <Note role="alert">{erroGeral}</Note>}

              <div className="flex flex-wrap justify-end gap-3 pt-1">
                <Link to="/solicitante" className={buttonClasses('outline')}>Cancelar</Link>
                <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                  {isSubmitting ? 'Registrando…' : 'Registrar ocorrência'}
                </Button>
              </div>
            </form>
          )}

          <ProximosPassos />
        </div>
      </section>
    </AreaAutenticada>
  );
}
