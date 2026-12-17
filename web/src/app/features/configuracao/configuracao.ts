import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../shared/icone/icone';
import { PainelLateral } from '../../shared/painel/painel';
import { TrabalhoPainel } from './paineis/trabalho/trabalho';
import { TrocarSenhaPainel } from './paineis/trocar-senha/trocar-senha';
import { BlocoDeCategorias } from './categorias/categorias';
import { BlocoDeNotificacoes } from './notificacoes/notificacoes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, BlocoDeCategorias, BlocoDeNotificacoes],
  templateUrl: './configuracao.html',
})
export class Configuracao implements OnInit, AfterViewInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly painel = inject(PainelLateral);
  private readonly aviso = inject(AvisoRapido);
  readonly espacos = inject(EspacosService);
  private readonly categorias = viewChild(BlocoDeCategorias);
  private readonly notificacoes = viewChild(BlocoDeNotificacoes);
  private vistaPronta = false;
  private focarCategorias = false;
  private focarNotificacoes = false;

  ngOnInit(): void {
    const alvo = this.rota.snapshot.queryParamMap.get('painel');
    if (alvo === 'novo-trabalho') this.abrirTrabalho();
    if (alvo === 'trocar-senha') this.abrirTrocarSenha();
    if (alvo)
      void this.router.navigate([], {
        relativeTo: this.rota,
        queryParams: { painel: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    this.rota.queryParamMap.subscribe((parametros) => {
      const secao = parametros.get('secao');
      if (secao !== 'categorias' && secao !== 'notificacoes') return;
      // A limpeza da URL é outra navegação, e o shell foca o h1 ao fim de cada uma:
      // o título das categorias só recebe o foco depois dela.
      void this.router
        .navigate([], {
          relativeTo: this.rota,
          queryParams: { secao: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        })
        .then(() => {
          this.focarCategorias = secao === 'categorias';
          this.focarNotificacoes = secao === 'notificacoes';
          this.focarQuandoPronto();
        });
    });
  }

  ngAfterViewInit(): void {
    this.vistaPronta = true;
    this.focarQuandoPronto();
  }

  abrirTrabalho(id?: number): void {
    const espaco =
      id === undefined ? null : (this.espacos.espacos().find((item) => item.id === id) ?? null);
    this.painel
      .abrir(TrabalhoPainel, { espaco })
      .afterClosed()
      .subscribe();
  }

  abrirTrocarSenha(): void {
    this.painel.abrir(TrocarSenhaPainel, {}).afterClosed().subscribe();
  }

  reativar(id: number, nome: string): void {
    this.espacos
      .reativar(id)
      .subscribe({ next: () => this.aviso.mostrar(`${nome} voltou para as abas.`) });
  }

  sair(): void {
    this.auth.sair().subscribe(() => void this.router.navigateByUrl('/entrar'));
  }

  private focarQuandoPronto(): void {
    if (!this.vistaPronta || (!this.focarCategorias && !this.focarNotificacoes)) return;
    queueMicrotask(() => {
      if (this.focarCategorias) this.categorias()?.focarTitulo();
      if (this.focarNotificacoes) this.notificacoes()?.focarTitulo();
      this.focarCategorias = false;
      this.focarNotificacoes = false;
    });
  }
}
