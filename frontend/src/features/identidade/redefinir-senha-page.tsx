import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../shared/core/api';
import { ehLimiteExcedido, formatarEspera, useEsperaDeLimite } from '../../shared/core/espera-limite';
import { AvisoLimite } from '../../shared/ui/aviso-limite';
import { Button, buttonClasses } from '../../shared/ui/button';
import { Note } from '../../shared/ui/note';
import { TextField } from '../../shared/ui/text-field';
import { AuthLayout } from './auth-layout';
import { redefinirSenha } from './identidade.api';
import {
  lerTokenDoFragmento, type RedefinirSenhaForm, type RedefinirSenhaFormValido, redefinirSenhaFormSchema,
} from './redefinicao-senha.schema';

function LinkInvalido() {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { tituloRef.current?.focus(); }, []);

  return (
    <AuthLayout espacamento={20}>
      <h1 ref={tituloRef} tabIndex={-1} className="text-[30px] font-extrabold leading-normal outline-none">
        Link inválido ou expirado
      </h1>
      <Note role="alert">
        Este link não é mais válido. Ele pode ter expirado, já ter sido usado ou ter sido substituído por um pedido mais recente.
      </Note>
      <Link to="/esqueci-senha" className={buttonClasses('primary', 'w-full')}>Pedir um novo link</Link>
      <p className="text-center text-[15px] leading-normal text-muted">
        <Link to="/login" className="font-bold text-brand underline-offset-4 hover:underline">Voltar para entrar</Link>
      </p>
    </AuthLayout>
  );
}

export function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // O token só existe no fragmento. É lido uma vez e o fragmento sai da barra de endereço e do histórico.
  const [token] = useState(() => lerTokenDoFragmento(location.hash));
  const [linkInvalido, setLinkInvalido] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const { restante, iniciar: iniciarEspera } = useEsperaDeLimite();

  useEffect(() => {
    if (location.hash) navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RedefinirSenhaForm, unknown, RedefinirSenhaFormValido>({
    resolver: zodResolver(redefinirSenhaFormSchema),
    defaultValues: { senha: '', confirmarSenha: '' },
  });

  if (!token || linkInvalido) return <LinkInvalido />;

  const rotuloDoBotao = restante > 0
    ? `Aguarde ${formatarEspera(restante)}`
    : isSubmitting ? 'Salvando…' : 'Redefinir senha';

  const onSubmit = handleSubmit(async ({ senha }) => {
    setErroGeral(null);
    try {
      await redefinirSenha({ token, senha });
      navigate('/login', { replace: true, state: { senhaRedefinida: true } });
    } catch (error) {
      if (ehLimiteExcedido(error)) {
        iniciarEspera(error.retryAfter);
      } else if (error instanceof ApiError && error.status === 400) {
        // A senha já passou pela validação local; o 400 genérico da API aqui é token inválido, expirado ou usado.
        setLinkInvalido(true);
      } else {
        setErroGeral(error instanceof ApiError ? error.message : 'Não foi possível redefinir a senha. Tente novamente.');
      }
    }
  });

  return (
    <AuthLayout espacamento={20}>
      <h1 className="text-[30px] font-extrabold leading-normal">Escolha uma nova senha</h1>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Redefinir senha">
        <TextField
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          hint="Mínimo de 8 caracteres"
          error={errors.senha?.message}
          {...register('senha')}
        />
        <TextField
          label="Confirmar nova senha"
          type="password"
          autoComplete="new-password"
          error={errors.confirmarSenha?.message}
          {...register('confirmarSenha')}
        />

        {erroGeral && <Note role="alert">{erroGeral}</Note>}
        {restante > 0 && <AvisoLimite />}

        <Button type="submit" className="w-full" disabled={isSubmitting || restante > 0} aria-busy={isSubmitting}>
          {rotuloDoBotao}
        </Button>
      </form>
    </AuthLayout>
  );
}
