import { useEffect, useState } from 'react';
import { ApiError } from '../core/api';
import { Button } from '../ui/button';
import { obterImagem } from './ocorrencias.api';

type Estado = { situacao: 'carregando' } | { situacao: 'pronta'; url: string } | { situacao: 'erro'; mensagem: string };

type ImagemProtegidaProps = {
  token: string;
  /** `imagemUrl` da ocorrência, que exige o token da sessão. */
  imagemUrl: string;
  alt: string;
};

/**
 * Imagem da ocorrência. A URL autorizada exige o cabeçalho Authorization, que um `<img src>` não envia: a imagem é
 * baixada com o token e exibida por uma URL `blob:` local, descartada ao sair da tela.
 */
export function ImagemProtegida({ token, imagemUrl, alt }: ImagemProtegidaProps) {
  const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    let url: string | null = null;
    setEstado({ situacao: 'carregando' });
    obterImagem(token, imagemUrl)
      .then((arquivo) => {
        if (!ativo) return;
        url = URL.createObjectURL(arquivo);
        setEstado({ situacao: 'pronta', url });
      })
      .catch((error: unknown) => {
        if (!ativo) return;
        setEstado({
          situacao: 'erro',
          mensagem: error instanceof ApiError && error.status === 404
            ? 'A imagem desta ocorrência não está disponível.'
            : 'Não foi possível carregar a imagem.',
        });
      });
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [token, imagemUrl, tentativa]);

  if (estado.situacao === 'pronta') {
    return <img src={estado.url} alt={alt} className="max-h-[420px] w-full rounded-2xl bg-canvas object-contain" />;
  }
  return (
    <div
      role={estado.situacao === 'erro' ? 'alert' : 'status'}
      className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-canvas p-4 text-center"
    >
      {estado.situacao === 'carregando' ? (
        <p className="text-sm text-muted">Carregando imagem…</p>
      ) : (
        <>
          <p className="text-sm text-muted">{estado.mensagem}</p>
          <Button variant="link" className="text-sm" onClick={() => setTentativa((valor) => valor + 1)}>Tentar novamente</Button>
        </>
      )}
    </div>
  );
}
