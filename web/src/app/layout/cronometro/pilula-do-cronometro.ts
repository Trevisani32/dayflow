import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { CronometroService } from '../../core/tempo/cronometro.service';
import { relogioDecorrido } from '../../core/tempo/formatos';
import { EspacosService } from '../../core/espacos/espacos.service';

@Component({ selector: 'app-pilula-do-cronometro', changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './pilula-do-cronometro.html', styleUrl: './pilula-do-cronometro.scss' })
export class PilulaDoCronometro {
  readonly cronometro = inject(CronometroService);
  private readonly espacos = inject(EspacosService);
  private readonly agora = signal(Date.now());
  private intervalo: ReturnType<typeof setInterval> | null = null;
  readonly texto = computed(() => relogioDecorrido(this.cronometro.decorrido(this.agora())));
  constructor() {
    void this.cronometro.carregar();
    effect(() => {
      if (this.cronometro.cronometro()) {
        if (!this.intervalo) this.intervalo = setInterval(() => this.agora.set(Date.now()), 1000);
      } else if (this.intervalo) { clearInterval(this.intervalo); this.intervalo = null; }
    });
    inject(DestroyRef).onDestroy(() => { if (this.intervalo) clearInterval(this.intervalo); });
  }
  cor(id: number): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.cor ?? 'var(--acc)'; }
  nomeDoEspaco(id: number): string { return this.espacos.espacos().find((espaco) => espaco.id === id)?.nome ?? ''; }
}
