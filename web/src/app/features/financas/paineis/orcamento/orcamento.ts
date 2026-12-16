import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { arvore, ordemDosNomes } from '../../../../core/financas/categorias';
import { FinancasService } from '../../../../core/financas/financas.service';
import { mensagemDoErro } from '../../../../core/http/erros-http';
import { lerNumero, valorDoCampo } from '../../../../core/financas/totais';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { Alerta } from '../../../../shared/alerta/alerta';
import { Icone } from '../../../../shared/icone/icone';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icone, Alerta],
  templateUrl: './orcamento.html',
  styleUrl: './orcamento.scss',
})
export class OrcamentoPainel {
  private readonly referencia = inject(MatDialogRef<OrcamentoPainel>);
  readonly financas = inject(FinancasService);
  private readonly aviso = inject(AvisoRapido);
  private readonly formularios = inject(FormBuilder);
  readonly erro = signal<Record<number, string>>({});
  readonly erroGeral = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly categorias = computed(() =>
    arvore(this.financas.categorias(), 'DESPESA', false)
      .filter((item) => item.nivel === 0)
      .map((item) => item.categoria)
      .sort((a, b) => ordemDosNomes(a.nome, b.nome)),
  );
  readonly formulario = this.formularios.group({});
  constructor() {
    this.categorias().forEach((categoria) => {
      this.formulario.addControl(
        String(categoria.id),
        this.formularios.control(
          categoria.uso.limite === null ? '' : valorDoCampo(categoria.uso.limite),
        ),
      );
    });
  }
  async salvar(): Promise<void> {
    if (this.enviando()) return;
    const limites: { categoriaId: number; limite: number }[] = [];
    const erros: Record<number, string> = {};
    this.categorias().forEach((categoria) => {
      const texto = this.formulario.get(String(categoria.id))?.value ?? '';
      if (!String(texto).trim()) return;
      const limite = lerNumero(String(texto));
      if (!limite || limite <= 0)
        erros[categoria.id] = 'Informe um valor, por exemplo 500,00, ou deixe em branco';
      else limites.push({ categoriaId: categoria.id, limite });
    });
    if (Object.keys(erros).length) {
      this.erro.set(erros);
      return;
    }
    this.enviando.set(true);
    this.erroGeral.set(null);
    try {
      await this.financas.salvarOrcamento(limites);
      this.referencia.close();
      this.aviso.mostrar('Orçamento salvo.');
    } catch (erro) {
      this.erroGeral.set(mensagemDoErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
  idDaCategoria(id: number): string {
    return String(id);
  }
  fechar(): void {
    this.referencia.close();
  }
}
