import { Condominio } from '../../src/features/identidade/condominio.model.js';
import { provisionarCondominio } from '../../src/features/identidade/provisionar-condominio.js';

/** Provisiona um condomínio pelo mesmo caminho do seed e devolve o condomínio e o código de convite em claro. */
export async function criarCondominioDeTeste(nome: string) {
  const resultado = await provisionarCondominio({ nome, rotacionar: false });
  if (resultado.resultado !== 'criado') throw new Error(`Condomínio de teste já existia: ${nome}`);
  const condominio = await Condominio.findOne({ nome }).orFail();
  return { condominio, id: condominio.id as string, codigo: resultado.codigo };
}
