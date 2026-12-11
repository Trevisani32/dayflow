import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { EspacosService } from '../../core/espacos/espacos.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { Icone } from '../../shared/icone/icone';
import { PainelLateral } from '../../shared/painel/painel';
import { TrabalhoPainel } from './paineis/trabalho/trabalho';
import { TrocarSenhaPainel } from './paineis/trocar-senha/trocar-senha';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  templateUrl: './configuracao.html',
})
export class Configuracao implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly painel = inject(PainelLateral);
  private readonly aviso = inject(AvisoRapido);
  readonly espacos = inject(EspacosService);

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
}
