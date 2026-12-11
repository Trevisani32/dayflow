import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AparenciaService } from '../aparencia/aparencia.service';
import { AuthService } from '../auth/auth.service';
import { AvisoRapido } from '../../shared/aviso-rapido/aviso-rapido';
import { EspacosService } from './espacos.service';

export const contaCarregadaGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  if (!auth.autenticado()) {
    return true;
  }
  const aparencia = inject(AparenciaService);
  const espacos = inject(EspacosService);
  const aviso = inject(AvisoRapido);
  void aparencia.carregar();
  await espacos.carregar();
  if (espacos.estado() === 'erro') {
    aviso.mostrar('Não foi possível carregar seus espaços.');
  }
  return true;
};
