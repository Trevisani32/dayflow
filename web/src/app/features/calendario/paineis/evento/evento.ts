import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { EventosService } from '../../../../core/calendario/eventos.service';
import { DadosDoEvento, Evento, NOMES_DAS_REPETICOES, Repeticao } from '../../../../core/calendario/evento';
import { dataCivil } from '../../../../core/atividades/prazo';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { mensagemDoCampo, mensagemDoErro } from '../../../../core/http/erros-http';
import { Relogio } from '../../../../core/tempo/relogio';
import { Alerta } from '../../../../shared/alerta/alerta';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../../../shared/icone/icone';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';

interface DadosDoPainel {
  readonly id?: number;
  readonly data?: string;
}

type CampoDoEvento =
  | 'titulo'
  | 'espacoId'
  | 'data'
  | 'inicio'
  | 'fim'
  | 'local'
  | 'descricao'
  | 'repeteAte';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alerta, Icone, ReactiveFormsModule],
  templateUrl: './evento.html',
})
export class EventoPainel {
  private readonly dados = inject(DADOS_DO_PAINEL) as DadosDoPainel;
  private readonly referencia = inject(MatDialogRef<EventoPainel>);
  private readonly eventos = inject(EventosService);
  private readonly selecao = inject(SelecaoDeEspaco);
  readonly espacos = inject(EspacosService);
  private readonly relogio = inject(Relogio);
  private readonly router = inject(Router);
  private readonly aviso = inject(AvisoRapido);
  private readonly destruir = inject(DestroyRef);
  readonly evento = signal<Evento | null>(null);
  readonly erroCarregamento = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly confirmando = signal(false);
  readonly errosDeCampo = signal<Partial<Record<CampoDoEvento, string>>>({});
  readonly repeticoes: readonly { readonly chave: Repeticao; readonly nome: string }[] = [
    { chave: 'DIARIA', nome: NOMES_DAS_REPETICOES.DIARIA },
    { chave: 'SEMANAL', nome: NOMES_DAS_REPETICOES.SEMANAL },
    { chave: 'MENSAL', nome: NOMES_DAS_REPETICOES.MENSAL },
    { chave: 'ANUAL', nome: NOMES_DAS_REPETICOES.ANUAL },
  ];
  readonly formulario = inject(FormBuilder).group({
    titulo: ['', [Validators.required, Validators.maxLength(120)]],
    espacoId: [this.selecao.espacoPadraoParaNovo(), Validators.required],
    data: [this.dados.data ?? dataCivil(this.relogio.agora()), Validators.required],
    inicio: [''],
    fim: [''],
    local: ['', Validators.maxLength(120)],
    descricao: ['', Validators.maxLength(2000)],
    repeticao: [null as Repeticao | null],
    repeteAte: [''],
  });

  constructor() {
    this.formulario.controls.repeticao.valueChanges
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe((repeticao) => {
        if (!repeticao) this.formulario.controls.repeteAte.setValue('');
      });
    if (this.dados.id) void this.carregar(this.dados.id);
  }

  get editando(): boolean {
    return !!this.dados.id;
  }

  fechar(): void {
    this.referencia.close();
  }

  erroDoCampo(campo: CampoDoEvento): string | null {
    return this.errosDeCampo()[campo] ?? null;
  }

  erroDoTitulo(): string | null {
    if (this.formulario.controls.titulo.touched && this.formulario.controls.titulo.invalid) {
      return 'Dê um título ao evento.';
    }
    return this.erroDoCampo('titulo');
  }

  erroDaData(): string | null {
    if (this.formulario.controls.data.touched && this.formulario.controls.data.invalid) {
      return 'Escolha a data.';
    }
    return this.erroDoCampo('data');
  }

  erroDoFim(): string | null {
    return this.erroDoCampo('fim');
  }

  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const dados = this.dadosParaEnviar();
    const erroLocal = this.validar(dados);
    if (this.formulario.invalid || erroLocal) {
      this.formulario.markAllAsTouched();
      if (erroLocal) this.errosDeCampo.set(erroLocal);
      return;
    }
    this.enviando.set(true);
    this.erro.set(null);
    this.errosDeCampo.set({});
    try {
      if (this.dados.id) {
        await this.eventos.editar(this.dados.id, dados);
        this.referencia.close();
        this.aviso.mostrar('Evento salvo.');
      } else {
        await this.eventos.criar(dados);
        this.referencia.close();
        await this.router.navigate(['/calendario'], { queryParams: { dia: dados.data } });
        this.aviso.mostrar('Evento criado.');
      }
    } catch (erro) {
      this.registrarErro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  async excluir(): Promise<void> {
    if (!this.dados.id || !this.evento()) return;
    if (!this.confirmando()) {
      this.confirmando.set(true);
      return;
    }
    try {
      await this.eventos.excluir(this.dados.id);
      this.referencia.close();
      this.aviso.mostrar('Evento excluído.');
    } catch (erro) {
      this.erro.set(mensagemDoErro(erro));
    }
  }

  cancelarExclusao(): void {
    this.confirmando.set(false);
  }

  private async carregar(id: number): Promise<void> {
    try {
      const evento = await this.eventos.obter(id);
      this.evento.set(evento);
      this.formulario.reset({
        titulo: evento.titulo,
        espacoId: evento.espacoId,
        data: evento.data,
        inicio: evento.inicio ?? '',
        fim: evento.fim ?? '',
        local: evento.local ?? '',
        descricao: evento.descricao ?? '',
        repeticao: evento.repeticao,
        repeteAte: evento.repeteAte ?? '',
      });
    } catch (erro) {
      const status = (erro as { readonly status?: number }).status;
      if (status === 404) this.erroCarregamento.set(true);
      else this.erro.set('Não foi possível carregar o evento.');
    }
  }

  private dadosParaEnviar(): DadosDoEvento {
    const valores = this.formulario.getRawValue();
    const repeticao = valores.repeticao ?? null;
    return {
      espacoId: valores.espacoId ?? 0,
      titulo: valores.titulo ?? '',
      data: valores.data ?? '',
      inicio: valores.inicio || null,
      fim: valores.fim || null,
      local: valores.local || null,
      descricao: valores.descricao || null,
      repeticao,
      repeteAte: repeticao ? (valores.repeteAte || null) : null,
    };
  }

  private validar(dados: DadosDoEvento): Partial<Record<CampoDoEvento, string>> | null {
    if (!dados.data) return { data: 'Escolha a data.' };
    if (dados.fim && !dados.inicio) return { fim: 'Escolha o início antes do fim.' };
    if (dados.inicio && dados.fim && dados.fim <= dados.inicio) {
      return { fim: 'O fim precisa ser depois do início.' };
    }
    if (dados.repeticao && dados.repeteAte && dados.repeteAte < dados.data) {
      return { repeteAte: 'O fim da repetição não pode ser antes da data do evento.' };
    }
    return null;
  }

  private registrarErro(erro: unknown): void {
    const erros = Object.fromEntries(
      (
        ['titulo', 'espacoId', 'data', 'inicio', 'fim', 'local', 'descricao', 'repeteAte'] as const
      ).flatMap((campo) => {
        const mensagem = mensagemDoCampo(erro, campo);
        return mensagem ? [[campo, mensagem]] : [];
      }),
    ) as Partial<Record<CampoDoEvento, string>>;
    this.errosDeCampo.set(erros);
    this.erro.set(
      Object.keys(erros).length
        ? null
        : mensagemDoErro(
            erro,
            this.dados.id
              ? 'Não foi possível salvar o evento. Tente novamente.'
              : 'Não foi possível criar o evento. Tente novamente.',
          ),
    );
  }
}
