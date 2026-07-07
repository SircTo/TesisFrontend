import { Usuario } from './usuario.model';

export interface Credenciales {
  correo: string;
  password: string;
}

export interface RespuestaLogin {
  token: string;
  usuario: Usuario;
}
