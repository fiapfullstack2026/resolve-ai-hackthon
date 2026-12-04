import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../shared/core/api';
import { ehLimiteExcedido, formatarEspera, useEsperaDeLimite } from '../../shared/core/espera-limite';
import { AvisoLimite } from '../../shared/ui/aviso-limite';
import { Button } from '../../shared/ui/button';
import { Note } from '../../shared/ui/note';
import { SegmentedTabs } from '../../shared/ui/segmented-tabs';
import { TextField } from '../../shared/ui/text-field';
import { areaDoPerfil } from './area-do-perfil';
import { AuthLayout } from './auth-layout';
import { entrar } from './identidade.api';
import { type LoginForm, type LoginFormValido, loginFormSchema } from './login.schema';
import { useSessao } from './sessao-context';

const ABAS = [
  { label: 'Entrar', to: '/login' },
  { label: 'Criar conta', to: '/cadastro' },
];

const CREDENCIAIS_INVALIDAS = 'E-mail ou senha incorretos.';

export function LoginPage() {
  const navigate = useNavigate();
  const senhaRedefinida = (useLocation().state as { senhaRedefinida?: boolean } | null)?.senhaRedefinida === true;
  const { iniciar } = useSessao();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const { restante, iniciar: iniciarEspera } = useEsperaDeLimite();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm, unknown, LoginFormValido>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', senha: '' },
  });

  const rotuloDoBotao = restante > 0
    ? `Aguarde ${formatarEspera(restante)}`
    : isSubmitting ? 'Entrando…' : 'Entrar';

  const onSubmit = handleSubmit(async (credenciais) => {
    setErroGeral(null);
    try {
      const sessao = await entrar(credenciais);
      iniciar(sessao);
      navigate(areaDoPerfil(sessao.usuario.perfil), { replace: true });
    } catch (error) {
      if (ehLimiteExcedido(error)) {
        iniciarEspera(error.retryAfter);
        setErroGeral(null);
      } else if (error instanceof ApiError && (error.status === 401 || error.status === 400)) {
        // Uma resposta só para e-mail inexistente e senha incorreta, como a API.
        setErroGeral(CREDENCIAIS_INVALIDAS);
      } else {
        setErroGeral(error instanceof ApiError ? error.message : 'Não foi possível entrar. Tente novamente.');
      }
    }
  });

  return (
    <AuthLayout espacamento={20}>
      <h1 className="text-[30px] font-extrabold leading-normal">Entrar na plataforma</h1>
      <SegmentedTabs label="Acesso" tabs={ABAS} />

      {senhaRedefinida && <Note role="status">Senha redefinida. Entre com a sua nova senha.</Note>}

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Entrar">
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="flex flex-col gap-2">
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            error={errors.senha?.message}
            {...register('senha')}
          />
          <Link to="/esqueci-senha" className="self-end text-[15px] font-bold text-brand underline-offset-4 hover:underline">
            Esqueci minha senha
          </Link>
        </div>

        {erroGeral && <Note role="alert">{erroGeral}</Note>}
        {restante > 0 && <AvisoLimite />}

        <Button type="submit" className="w-full" disabled={isSubmitting || restante > 0} aria-busy={isSubmitting}>
          {rotuloDoBotao}
        </Button>
      </form>

      <p className="text-center text-[15px] leading-normal text-muted">
        Ainda não tem conta?{' '}
        <Link to="/cadastro" className="font-bold text-brand underline-offset-4 hover:underline">Criar conta</Link>
      </p>
    </AuthLayout>
  );
}
