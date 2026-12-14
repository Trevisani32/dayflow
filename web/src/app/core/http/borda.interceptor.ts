import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';

export const bordaInterceptor: HttpInterceptorFn = (requisicao, next) => {
  const aviso = inject(AvisoRapido);
  return next(requisicao).pipe(
    catchError((erro: unknown) => {
      if (
        requisicao.url.startsWith('/api/') &&
        erro instanceof HttpErrorResponse &&
        (erro.status === 0 || erro.status === 504)
      ) {
        void import('./reentrada-na-borda')
          .then(({ ambienteDoNavegador, conferirBorda }) =>
            conferirBorda({
              ...ambienteDoNavegador(),
              avisar: (texto) => aviso.mostrar(texto),
            }),
          )
          .catch(() => undefined);
      }
      return throwError(() => erro);
    }),
  );
};
