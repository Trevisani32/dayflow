export interface UsuarioResponse {
  readonly id: number;
  readonly nome: string;
  readonly email: string;
}

export interface SessaoResponse {
  readonly tokenAcesso: string;
  readonly usuario: UsuarioResponse;
}
