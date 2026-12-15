import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { PaineisDeAtividade } from '../../features/atividades/paineis-de-atividade';
import { PaineisDeEvento } from '../../features/calendario/paineis-de-evento';
import { PaineisDeAviso } from '../../features/avisos/paineis-de-aviso';
import { PaineisDeMeta } from '../../features/metas/paineis-de-meta';
import { ItemDaBusca, ProvedorDaBusca } from './busca';
import { combina } from './provedor-de-telas';

@Injectable({ providedIn: 'root' })
export class ProvedorDeAcoes implements ProvedorDaBusca {
  private readonly router = inject(Router);
  private readonly aparencia = inject(AparenciaService);
  private readonly auth = inject(AuthService);
  private readonly paineis = inject(PaineisDeAtividade);
  private readonly paineisDeEvento = inject(PaineisDeEvento);
  private readonly paineisDeAviso = inject(PaineisDeAviso);
  private readonly paineisDeMeta = inject(PaineisDeMeta);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    const escuro = document.documentElement.dataset['esc'] === 'dark';
    const itens: readonly ItemDaBusca[] = [
      {
        id: 'acao:atividade',
        grupo: 'acoes',
        titulo: 'Nova atividade',
        icone: 'add',
        palavras: ['criar', 'tarefa', 'quadro'],
        executar: () => this.paineis.abrirNova(),
      },
      {
        id: 'acao:evento',
        grupo: 'acoes',
        titulo: 'Novo evento',
        icone: 'add',
        palavras: ['criar', 'agenda', 'compromisso'],
        executar: () => this.paineisDeEvento.abrirNovo(),
      },
      {
        id: 'acao:aviso',
        grupo: 'acoes',
        titulo: 'Novo aviso',
        icone: 'add',
        palavras: ['criar', 'recado', 'mural'],
        executar: () => this.paineisDeAviso.abrirNovo(),
      },
      {
        id: 'acao:meta',
        grupo: 'acoes',
        titulo: 'Nova meta',
        icone: 'add',
        palavras: ['criar', 'objetivo', 'sonho'],
        executar: () => this.paineisDeMeta.abrirNova(),
      },
      {
        id: 'acao:tema',
        grupo: 'acoes',
        titulo: `Usar o tema ${escuro ? 'claro' : 'escuro'}`,
        icone: escuro ? 'sol' : 'lua',
        executar: () => this.aparencia.alternarTema(),
      },
      {
        id: 'acao:trabalho',
        grupo: 'acoes',
        titulo: 'Adicionar trabalho',
        icone: 'add',
        executar: () =>
          void this.router.navigate(['/configuracao'], {
            queryParams: { painel: 'novo-trabalho' },
          }),
      },
      {
        id: 'acao:senha',
        grupo: 'acoes',
        titulo: 'Trocar minha senha',
        icone: 'config',
        executar: () =>
          void this.router.navigate(['/configuracao'], { queryParams: { painel: 'trocar-senha' } }),
      },
      {
        id: 'acao:aparencia',
        grupo: 'acoes',
        titulo: 'Aparência: cores e fontes',
        icone: 'paleta',
        executar: () => void this.router.navigateByUrl('/aparencia'),
      },
      {
        id: 'acao:sair',
        grupo: 'acoes',
        titulo: 'Sair da conta',
        icone: 'sair',
        executar: () => this.auth.sair().subscribe(() => void this.router.navigateByUrl('/entrar')),
      },
    ];
    return of(itens.filter((item) => combina(termo, [item.titulo, ...(item.palavras ?? [])])));
  }
}
