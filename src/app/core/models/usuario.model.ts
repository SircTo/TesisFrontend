import { Rol } from './rol.model';

export type EstadoUsuario = 'activo' | 'inactivo';

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: Rol;
  // Presente en el listado de usuarios; ausente en la respuesta de login.
  estado?: EstadoUsuario;
}
