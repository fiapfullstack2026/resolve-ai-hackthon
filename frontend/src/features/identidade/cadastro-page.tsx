import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ApiError } from '../../shared/core/api';
import { buttonClasses, Button } from '../../shared/ui/button';
import { Note } from '../../shared/ui/note';
import { SegmentedTabs } from '../../shared/ui/segmented-tabs';
import { TextField } from '../../shared/ui/text-field';
import { AuthLayout } from './auth-layout';
import { type CadastroForm, type CadastroFormValido, cadastroFormSchema } from './cadastro.schema';
import { cadastrar, type Usuario } from './identidade.api';

const ABAS = [
  { label: 'Entrar', to: '/login' },
  { label: 'Criar conta', to: '/cadastro' },
];

export function CadastroPage() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const sucessoRef = useRef<HTMLHeadingElement>(null);

  const {
    register, handleSubmit, setError, formState: { errors, isSubmitting },
  } = useForm<CadastroForm, unknown, CadastroFormValido>({
    resolver: zodResolver(cadastroFormSchema),
    defaultValues: {
      nome: '', email: '', condominio: '', bloco: '', apartamento: '', senha: '', confirmarSenha: '',
    },
  });

  useEffect(() => {
    if (usuario) sucessoRef.current?.focus();
  }, [usuario]);

  const onSubmit = handleSubmit(async ({ confirmarSenha: _confirmacao, ...dados }) => {
    setErroGeral(null);
    try {
      setUsuario(await cadastrar(dados));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { message: 'Já existe uma conta com este e-mail. Entre ou use outro e-mail.' }, { shouldFocus: true });
      } else if (error instanceof ApiError && error.status === 400) {
        setErroGeral('Confira os dados informados e tente novamente.');
      } else {
        setErroGeral(error instanceof ApiError ? error.message : 'Não foi possível criar sua conta. Tente novamente.');
      }
    }
  });

  if (usuario) {
    return (
      <AuthLayout>
        <h1 ref={sucessoRef} tabIndex={-1} className="text-[30px] font-extrabold leading-normal outline-none">
          Conta criada!
        </h1>
        <Note role="status">
          Tudo certo, {usuario.nome}. Agora entre com o e-mail <strong>{usuario.email}</strong> e a senha que você cadastrou.
        </Note>
        <Link to="/login" className={buttonClasses('primary', 'w-full')}>Entrar</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-[30px] font-extrabold leading-normal">Criar sua conta</h1>
      <SegmentedTabs label="Acesso" tabs={ABAS} />

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[15px]" aria-label="Criar conta">
        <TextField
          label="Nome completo"
          autoComplete="name"
          error={errors.nome?.message}
          {...register('nome')}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Condomínio"
          autoComplete="organization"
          error={errors.condominio?.message}
          {...register('condominio')}
        />
        <div className="flex gap-3.5">
          <TextField
            label="Bloco"
            autoComplete="address-line1"
            error={errors.bloco?.message}
            {...register('bloco')}
          />
          <TextField
            label="Apartamento"
            autoComplete="address-line2"
            error={errors.apartamento?.message}
            {...register('apartamento')}
          />
        </div>
        <TextField
          label="Senha"
          type="password"
          autoComplete="new-password"
          hint="Mínimo de 8 caracteres"
          error={errors.senha?.message}
          {...register('senha')}
        />
        <TextField
          label="Confirmar senha"
          type="password"
          autoComplete="new-password"
          error={errors.confirmarSenha?.message}
          {...register('confirmarSenha')}
        />

        {erroGeral && <Note role="alert">{erroGeral}</Note>}

        <Button type="submit" className="w-full" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>

      <p className="text-center text-[15px] leading-normal text-muted">
        Já tem conta?{' '}
        <Link to="/login" className="font-bold text-brand underline-offset-4 hover:underline">Entrar</Link>
      </p>
    </AuthLayout>
  );
}
