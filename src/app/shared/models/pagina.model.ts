/** Resultado paginado por el servidor (LIMIT/OFFSET), común a varios listados. */
export interface Pagina<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}
