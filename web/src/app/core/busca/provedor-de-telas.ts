import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { NAVEGACAO } from '../../layout/navegacao';
import { ItemDaBusca, ProvedorDaBusca } from './busca';

@Injectable({ providedIn: 'root' })
export class ProvedorDeTelas implements ProvedorDaBusca {
  private readonly router = inject(Router);

  itens(termo: string): Observable<readonly ItemDaBusca[]> {
    return of(
      NAVEGACAO.filter((item) => combina(termo, [item.rotulo, ...item.palavras])).map((item) => ({
        id: `tela:${item.rota}`,
        grupo: 'telas' as const,
        titulo: `Ir para ${item.rotulo}`,
        icone: item.icone,
        palavras: item.palavras,
        executar: () => void this.router.navigateByUrl(item.rota),
      })),
    );
  }
}

export function combina(termo: string, textos: readonly string[]): boolean {
  if (!termo) return true;
  return textos.some((texto) =>
    texto
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLocaleLowerCase()
      .includes(termo),
  );
}
