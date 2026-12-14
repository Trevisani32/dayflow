export interface AmbienteDaBorda {
  fetch(url: string, init: RequestInit): Promise<Pick<Response, 'status' | 'type'>>;
  navegar(url: string): void;
  agora(): number;
  lerMarca(): string | null;
  gravarMarca(valor: string): void;
  online(): boolean;
  avisar(texto: string): void;
}

export const REENTRADA = '/?ngsw-bypass=true';
export const MARCA = 'dayflow:reentrada-na-borda';
export const INTERVALO_MINIMO_MS = 5 * 60 * 1000;
const INTERVALO_DA_SONDA_MS = 30 * 1000;
const AVISO_SESSAO_VENCIDA = 'A sessão de acesso venceu. Feche e abra o DayFlow de novo; se continuar, abra pelo navegador.';

let emAndamento: Promise<boolean> | undefined;
let ultimaSonda: number | undefined;
let avisou = false;

export function ambienteDoNavegador(avisar: (texto: string) => void = () => undefined): AmbienteDaBorda {
  return {
    fetch: (url, init) => globalThis.fetch(url, init),
    navegar: (url) => location.assign(url),
    agora: () => Date.now(),
    lerMarca: () => {
      try {
        return sessionStorage.getItem(MARCA);
      } catch {
        return null;
      }
    },
    gravarMarca: (valor) => {
      try {
        sessionStorage.setItem(MARCA, valor);
      } catch {
        // O redirecionamento continua seguro quando o navegador bloqueia armazenamento.
      }
    },
    online: () => navigator.onLine,
    avisar,
  };
}

export function conferirBorda(ambiente: AmbienteDaBorda = ambienteDoNavegador()): Promise<boolean> {
  if (emAndamento) return emAndamento;
  emAndamento = conferir(ambiente).finally(() => {
    emAndamento = undefined;
  });
  return emAndamento;
}

async function conferir(ambiente: AmbienteDaBorda): Promise<boolean> {
  if (!ambiente.online()) return false;
  const agora = ambiente.agora();
  if (ultimaSonda !== undefined && agora - ultimaSonda < INTERVALO_DA_SONDA_MS) return false;
  ultimaSonda = agora;

  let resposta: Pick<Response, 'status' | 'type'>;
  try {
    resposta = await ambiente.fetch(REENTRADA, {
      redirect: 'manual',
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch {
    return false;
  }
  if (resposta.type !== 'opaqueredirect' && resposta.status !== 401) return false;

  const valorDaMarca = ambiente.lerMarca();
  const marca = valorDaMarca === null ? Number.NaN : Number(valorDaMarca);
  if (Number.isFinite(marca) && agora - marca < INTERVALO_MINIMO_MS) {
    if (!avisou) {
      avisou = true;
      ambiente.avisar(AVISO_SESSAO_VENCIDA);
    }
    return false;
  }

  ambiente.gravarMarca(String(agora));
  ambiente.navegar(REENTRADA);
  return true;
}

export function reiniciarParaTestes(): void {
  emAndamento = undefined;
  ultimaSonda = undefined;
  avisou = false;
}
