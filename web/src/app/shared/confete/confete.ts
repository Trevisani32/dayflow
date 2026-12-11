import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Confete {
  private readonly documento = inject(DOCUMENT);

  soltar(origem: Element | null): void {
    if (
      typeof matchMedia !== 'function' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const retangulo = origem?.getBoundingClientRect() ?? {
      left: innerWidth / 2,
      top: innerHeight / 2,
      width: 0,
      height: 0,
    };
    const x = retangulo.left + retangulo.width / 2;
    const y = retangulo.top + retangulo.height / 2;
    const estilos = getComputedStyle(this.documento.documentElement);
    const cores = ['--acc', '--pessoal', '--trabalho']
      .map((nome) => estilos.getPropertyValue(nome).trim())
      .concat('#ffcc33');
    for (let indice = 0; indice < 24; indice++) {
      const elemento = this.documento.createElement('i');
      elemento.className = 'confete';
      elemento.style.left = `${x}px`;
      elemento.style.top = `${y}px`;
      elemento.style.background = cores[indice % cores.length];
      this.documento.body.append(elemento);
      const angulo = Math.random() * Math.PI * 2;
      const velocidade = 50 + Math.random() * 90;
      const dx = Math.cos(angulo) * velocidade;
      const dy = Math.sin(angulo) * velocidade - 70;
      const animacao = (elemento as HTMLElement & { animate: Element['animate'] }).animate(
        [
          { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy + 140}px)) rotate(${Math.random() * 720 - 360}deg)`,
            opacity: 0,
          },
        ],
        { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' },
      );
      animacao.onfinish = () => elemento.remove();
    }
  }
}
