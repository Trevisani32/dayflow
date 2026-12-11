import { Aparencia, CANTOS, FONTES } from './aparencia';
import { sobreCor } from './contraste';

export function variaveisDaAparencia(
  aparencia: Aparencia,
  cores: { readonly pessoal: string; readonly trabalho: string },
): Record<string, string> {
  const fonte = FONTES[aparencia.fonte];
  return {
    '--acc': aparencia.destaque,
    '--on-acc': sobreCor(aparencia.destaque),
    '--ft': fonte.titulo,
    '--fb': fonte.texto,
    '--r': CANTOS[aparencia.cantos].valor,
    '--veu': `${aparencia.veu}%`,
    '--pessoal': cores.pessoal,
    '--on-pessoal': sobreCor(cores.pessoal),
    '--trabalho': cores.trabalho,
    '--on-trabalho': sobreCor(cores.trabalho),
  };
}

export function atributosDaAparencia(
  aparencia: Aparencia,
  escuroNoSistema: boolean,
  temImagem: boolean,
): Record<string, string | null> {
  const escuro =
    aparencia.tema === 'escuro' || (aparencia.tema === 'automatico' && escuroNoSistema);
  return {
    'data-theme': aparencia.tema === 'automatico' ? null : escuro ? 'dark' : 'light',
    'data-esc': escuro ? 'dark' : 'light',
    'data-fundo': aparencia.fundo === 'imagem' && !temImagem ? 'aurora' : aparencia.fundo,
  };
}
