import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ApiError } from '../../shared/core/api';
import { ehLimiteExcedido, formatarEspera, useEsperaDeLimite } from '../../shared/core/espera-limite';
import { AvisoLimite } from '../../shared/ui/aviso-limite';
import { Button, buttonClasses } from '../../shared/ui/button';
import { Note } from '../../shared/ui/note';
import { TextField } from '../../shared/ui/text-field';
import { AuthLayout } from './auth-layout';
import { pedirRedefinicaoDeSenha } from './identidade.api';
import {
  type EsqueciSenhaForm, type EsqueciSenhaFormValido, esqueciSenhaFormSchema,
} from './redefinicao-senha.schema';

export function EsqueciSenhaPage() {
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const { restante, iniciar: iniciarEspera } = useEsperaDeLimite();
  const confirmacaoRef = useRef<HTMLHeadingElement>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<EsqueciSenhaForm, unknown, EsqueciSenhaFormValido>({
    resolver: zodResolver(esqueciSenhaFormSchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (enviadoPara) confirmacaoRef.current?.focus();
  }, [enviadoPara]);

  const rotuloDoBotao = restante > 0
    ? `Aguarde ${formatarEspera(restante)}`
    : isSubmitting ? 'Enviando…' : 'Enviar link';

  const onSubmit = handleSubmit(async ({ email }) => {
    setErroGeral(null);
    try {
      await pedirRedefinicaoDeSenha(email);
      // A API responde igual para e-mail cadastrado e não cadastrado; a tela também.
      setEnviadoPara(email);
    } catch (error) {
      if (ehLimiteExcedido(error)) {
        iniciarEspera(error.retryAfter);
      } else {
        setErroGeral(error instanceof ApiError ? error.message : 'Não foi possível enviar o pedido. Tente novamente.');
      }
    }
  });

  if (enviadoPara) {
    return (
      <AuthLayout espacamento={20}>
        <h1 ref={confirmacaoRef} tabIndex={-1} className="text-[30px] font-extrabold leading-normal outline-none">
          Verifique seu e-mail
        </h1>
        <Note role="status">
          Se existir uma conta com o e-mail <strong>{enviadoPara}</strong>, enviamos um link para você escolher uma nova
          senha. O link vale por 30 minutos e só pode ser usado uma vez. Não chegou? Confira a caixa de spam.
        </Note>
        <Link to="/login" className={buttonClasses('primary', 'w-full')}>Voltar para entrar</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout espacamento={20}>
      <h1 className="text-[30px] font-extrabold leading-normal">Recuperar senha</h1>
      <p className="text-[15px] leading-normal text-muted">
        Informe o e-mail da sua conta. Se ele estiver cadastrado, enviaremos um link para você escolher uma nova senha.
      </p>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Recuperar senha">
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />

        {erroGeral && <Note role="alert">{erroGeral}</Note>}
        {restante > 0 && <AvisoLimite />}

        <Button type="submit" className="w-full" disabled={isSubmitting || restante > 0} aria-busy={isSubmitting}>
          {rotuloDoBotao}
        </Button>
      </form>

      <p className="text-center text-[15px] leading-normal text-muted">
        Lembrou a senha?{' '}
        <Link to="/login" className="font-bold text-brand underline-offset-4 hover:underline">Entrar</Link>
      </p>
    </AuthLayout>
  );
}
