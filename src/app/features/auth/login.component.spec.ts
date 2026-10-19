import { fechaPortada, saludoSegunHora } from './login.component';

describe('login: saludo y fecha de la portada', () => {
  it('saluda según la hora', () => {
    expect(saludoSegunHora(5)).toBe('Buenos días');
    expect(saludoSegunHora(11)).toBe('Buenos días');
    expect(saludoSegunHora(12)).toBe('Buenas tardes');
    expect(saludoSegunHora(19)).toBe('Buenas tardes');
    expect(saludoSegunHora(20)).toBe('Buenas noches');
    expect(saludoSegunHora(2)).toBe('Buenas noches');
  });

  it('arma la fecha con el día de la semana en mayúscula', () => {
    expect(fechaPortada(new Date(2026, 9, 18))).toBe('Domingo 18 de octubre');
    expect(fechaPortada(new Date(2026, 0, 7))).toBe('Miércoles 7 de enero');
  });
});
