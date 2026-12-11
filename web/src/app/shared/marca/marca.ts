import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-marca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="marca-simbolo" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        <path d="M5 23c0-9 5-15 13-17-1 9-5 15-13 17Z" fill="var(--pessoal)" />
        <path d="M13 26c1-9 7-14 14-14-1 8-5 13-14 14Z" fill="var(--trabalho)" />
        <path d="M11 12c4-5 9-6 14-5-3 6-7 8-14 5Z" fill="var(--acc)" />
      </svg>
    </span>
    @if (!compacta()) {
      <span class="nome">DayFlow</span>
    }
  `,
})
export class Marca {
  readonly compacta = input(false);
}
