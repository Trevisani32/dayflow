import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { NAVEGACAO } from '../navegacao';
import { inicial } from '../../shared/avatar/inicial';
import { Icone } from '../../shared/icone/icone';
import { Marca } from '../../shared/marca/marca';

@Component({
  selector: 'app-lateral',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Marca, RouterLink, RouterLinkActive],
  templateUrl: './lateral.html',
})
export class Lateral {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly navegacao = NAVEGACAO;
  readonly recolhida = signal(this.lerEstado());
  readonly usuario = this.auth.usuario;

  alternar(): void {
    const recolhida = !this.recolhida();
    this.recolhida.set(recolhida);
    try {
      localStorage.setItem('dayflow:lateral', recolhida ? 'recolhida' : 'aberta');
    } catch {
      return;
    }
  }

  sair(): void {
    this.auth.sair().subscribe(() => void this.router.navigateByUrl('/entrar'));
  }

  letra(nome: string): string {
    return inicial(nome);
  }

  private lerEstado(): boolean {
    try {
      return localStorage.getItem('dayflow:lateral') === 'recolhida';
    } catch {
      return false;
    }
  }
}
