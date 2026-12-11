import { InjectionToken } from '@angular/core';

export const AGORA = new InjectionToken<Date>('AGORA', {
  factory: () => new Date(),
});
