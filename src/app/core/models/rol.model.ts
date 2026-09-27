export type Rol = 'administrador' | 'garzon' | 'jefe_cocina' | 'cocina' | 'barra';

// Roles de las pantallas KDS: entran con PIN y solo ven su estación.
export const ROLES_ESTACION: Rol[] = ['cocina', 'barra'];

export function esRolEstacion(rol?: Rol | null): boolean {
  return !!rol && ROLES_ESTACION.includes(rol);
}

// Pantalla a la que va cada rol al iniciar sesión.
export function rutaInicial(rol?: Rol | null): string {
  if (rol === 'cocina') return '/cocina';
  if (rol === 'barra') return '/barra';
  return '/inicio';
}
