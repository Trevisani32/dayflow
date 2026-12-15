import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { describe, expect, it, vi } from 'vitest';
import { EspacosService } from '../../../../core/espacos/espacos.service';
import { SelecaoDeEspaco } from '../../../../core/espacos/selecao-de-espaco';
import type { Meta, Sonho } from '../../../../core/metas/meta';
import { MetasService } from '../../../../core/metas/metas.service';
import { AvisoRapido } from '../../../../shared/aviso-rapido/aviso-rapido';
import { DADOS_DO_PAINEL } from '../../../../shared/painel/painel';
import { SonhoPainel } from './sonho';

function sonho(parcial: Partial<Sonho> = {}): Sonho { return { id: 1, espacoId: 1, nome: 'Viagem', descricao: null, ilustracao: 'MONTANHA', criadoEm: '', atualizadoEm: '', ...parcial }; }
function meta(parcial: Partial<Meta> = {}): Meta { return { id: 1, espacoId: 1, sonhoId: 1, titulo: 'Ler', prazo: null, medida: 'ETAPAS', situacao: 'ATIVA', unidade: null, alvo: null, valorAtual: null, etapas: [], criadoEm: '', atualizadoEm: '', ...parcial }; }

describe('SonhoPainel', () => {
  function criar(id?: number) {
    const sonhos = signal<readonly Sonho[]>(id ? [sonho()] : []); const metas = signal<readonly Meta[]>(id ? [meta()] : []); const criarSonho = vi.fn().mockResolvedValue(sonho()); const editarSonho = vi.fn().mockResolvedValue(sonho()); const excluirSonho = vi.fn().mockResolvedValue(undefined); const fechar = vi.fn();
    const mostrarAviso = vi.fn();
    TestBed.configureTestingModule({ imports: [SonhoPainel], providers: [
      { provide: DADOS_DO_PAINEL, useValue: id ? { id } : {} }, { provide: MatDialogRef, useValue: { close: fechar } },
      { provide: MetasService, useValue: { sonhos, metas, sonhoPorId: (chave: number) => sonhos().find((item) => item.id === chave) ?? null, obterSonho: vi.fn().mockResolvedValue(sonho()), criarSonho, editarSonho, excluirSonho } },
      { provide: EspacosService, useValue: { pessoal: signal({ id: 1, nome: 'Pessoal' }), trabalhosAtivos: signal([{ id: 2, nome: 'Trabalho' }]) } },
      { provide: SelecaoDeEspaco, useValue: { espacoPadraoParaNovo: signal(1) } }, { provide: AvisoRapido, useValue: { mostrar: mostrarAviso } },
    ] });
    const fixture = TestBed.createComponent(SonhoPainel); fixture.detectChanges(); return { fixture, criarSonho, editarSonho, excluirSonho, fechar, metas, mostrarAviso };
  }

  it('marca Montanha por padrão', () => { const { fixture } = criar(); expect((fixture.nativeElement.querySelector('input[value=MONTANHA]') as HTMLInputElement).checked).toBe(true); });
  it('mantém os dois rádios no grupo de ilustração', () => { const { fixture } = criar(); expect(Array.from(fixture.nativeElement.querySelectorAll('input[type=radio]') as NodeListOf<HTMLInputElement>).map((campo) => campo.name)).toEqual(['ilustracao', 'ilustracao']); });
  it('cria descrição nula quando o campo está vazio', async () => { const { fixture, criarSonho } = criar(); fixture.componentInstance.formulario.patchValue({ nome: ' Viagem ', descricao: '   ' }); await fixture.componentInstance.salvar(); expect(criarSonho).toHaveBeenCalledWith(expect.objectContaining({ nome: 'Viagem', descricao: null, ilustracao: 'MONTANHA' })); });
  it('mantém descrição preenchida', async () => { const { fixture, criarSonho } = criar(); fixture.componentInstance.formulario.patchValue({ nome: 'Viagem', descricao: 'Japão' }); await fixture.componentInstance.salvar(); expect(criarSonho).toHaveBeenCalledWith(expect.objectContaining({ descricao: 'Japão' })); });
  it('valida nome obrigatório sem chamar o serviço', async () => { const { fixture, criarSonho } = criar(); fixture.componentInstance.formulario.controls.nome.setValue('   '); await fixture.componentInstance.salvar(); fixture.detectChanges(); expect(criarSonho).not.toHaveBeenCalled(); expect(fixture.nativeElement.textContent).toContain('Dê um nome ao sonho.'); });
  it('mostra aviso de migração para uma meta ligada ao trocar espaço', async () => { const { fixture } = criar(1); await fixture.whenStable(); fixture.componentInstance.formulario.controls.espacoId.setValue(2); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('A meta deste sonho vai junto para o novo espaço.'); });
  it('mostra aviso plural de migração', async () => { const { fixture, metas } = criar(1); await fixture.whenStable(); metas.set([meta(), meta({ id: 2 })]); fixture.componentInstance.formulario.controls.espacoId.setValue(2); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('As 2 metas deste sonho vão junto para o novo espaço.'); });
  it('exige confirmação antes de excluir e depois chama o serviço', async () => { const { fixture, excluirSonho } = criar(1); await fixture.componentInstance.excluir(); expect(excluirSonho).not.toHaveBeenCalled(); await fixture.componentInstance.excluir(); expect(excluirSonho).toHaveBeenCalledWith(1); });
  it('escolhe Casa pelo rótulo e envia a ilustração selecionada', async () => { const { fixture, criarSonho } = criar(); const casa = fixture.nativeElement.querySelectorAll('.opcoes-t label')[1] as HTMLLabelElement; casa.click(); fixture.componentInstance.formulario.controls.nome.setValue('Casa própria'); await fixture.componentInstance.salvar(); expect((fixture.nativeElement.querySelector('input[value=CASA]') as HTMLInputElement).checked).toBe(true); expect(criarSonho).toHaveBeenCalledWith(expect.objectContaining({ ilustracao: 'CASA' })); });
  it('avisa depois de criar o sonho', async () => { const { fixture, mostrarAviso } = criar(); fixture.componentInstance.formulario.controls.nome.setValue('Viagem'); await fixture.componentInstance.salvar(); expect(mostrarAviso).toHaveBeenCalledWith('Sonho criado. Agora ligue metas a ele.'); });
  it('avisa que a exclusão transforma metas em soltas', async () => { const { fixture, mostrarAviso } = criar(1); await fixture.componentInstance.excluir(); await fixture.componentInstance.excluir(); expect(mostrarAviso).toHaveBeenCalledWith('Sonho excluído. As metas dele viraram metas soltas.'); });
  it('mostra o erro 422 do limite no alerta', async () => { const { fixture, criarSonho } = criar(); criarSonho.mockRejectedValueOnce(new HttpErrorResponse({ status: 422, error: { codigo: 'LIMITE_DE_METAS', detail: 'Este espaço já tem 200 metas.' } })); fixture.componentInstance.formulario.controls.nome.setValue('Casa'); await fixture.componentInstance.salvar(); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('app-alerta')?.textContent).toContain('Este espaço já tem 200 metas.'); });
  it('abre a edição com os dados já carregados na coleção', () => { const { fixture } = criar(1); expect((fixture.nativeElement.querySelector('#nome-sonho') as HTMLInputElement).value).toBe('Viagem'); });
  it('preserva a edição feita antes da resposta detalhada', async () => { const { fixture } = criar(1); fixture.componentInstance.formulario.controls.nome.setValue('Digitado antes'); await fixture.whenStable(); expect(fixture.componentInstance.formulario.controls.nome.value).toBe('Digitado antes'); });
  it('liga o erro do nome ao campo', async () => { const { fixture } = criar(); fixture.componentInstance.formulario.controls.nome.setValue(''); await fixture.componentInstance.salvar(); fixture.detectChanges(); const campo = fixture.nativeElement.querySelector('#nome-sonho') as HTMLInputElement; expect(campo.getAttribute('aria-invalid')).toBe('true'); expect(campo.getAttribute('aria-describedby')).toBe('erro-nome-sonho'); });
  it('ignora uma segunda exclusão enquanto a primeira está em curso', async () => { const { fixture, excluirSonho } = criar(1); let responder: () => void = () => undefined; excluirSonho.mockImplementationOnce(() => new Promise<void>((resolve) => { responder = resolve; })); await fixture.componentInstance.excluir(); const primeira = fixture.componentInstance.excluir(); const segunda = fixture.componentInstance.excluir(); expect(excluirSonho).toHaveBeenCalledOnce(); responder(); await Promise.all([primeira, segunda]); });
  it('não avisa mudança quando o espaço continua o mesmo', async () => { const { fixture } = criar(1); await fixture.whenStable(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('vai junto para o novo espaço'); });
  it('inclui meta concluída no aviso de mudança de espaço', async () => { const { fixture, metas } = criar(1); await fixture.whenStable(); metas.set([meta({ situacao: 'CONCLUIDA' })]); fixture.componentInstance.formulario.controls.espacoId.setValue(2); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('A meta deste sonho vai junto para o novo espaço.'); });
  it('preenche a ilustração gravada ao editar', async () => { const { fixture } = criar(1); await fixture.whenStable(); (TestBed.inject(MetasService).obterSonho as ReturnType<typeof vi.fn>).mockResolvedValueOnce(sonho({ ilustracao: 'CASA' })); await (fixture.componentInstance as unknown as { carregar(id: number): Promise<void> }).carregar(1); expect(fixture.componentInstance.formulario.controls.ilustracao.value).toBe('CASA'); });
});
