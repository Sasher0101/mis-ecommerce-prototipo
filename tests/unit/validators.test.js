const { isValidEmail, passwordProblems, escapeHtml, MAX_QTY_PER_ITEM } = require('../../src/validators');

describe('Validadores (partición de equivalencia)', () => {
  test.each(['ana@correo.com', 'a.b-c@dominio.pe', 'x@y.co'])('correo válido: %s', (e) => {
    expect(isValidEmail(e)).toBe(true);
  });
  test.each(['anacorreo.com', 'ana@', '@correo.com', 'ana@correo', 'ana @correo.com', '', null, undefined, 42])(
    'correo inválido: %p',
    (e) => expect(isValidEmail(e)).toBe(false)
  );
  test('correo de más de 254 caracteres se rechaza (valor límite)', () => {
    expect(isValidEmail(`${'a'.repeat(250)}@x.com`)).toBe(false);
  });
  test('correo de exactamente 254 caracteres es válido y de 255 es inválido (valor límite)', () => {
    const suffix = '@x.com';
    expect(isValidEmail(`${'a'.repeat(254 - suffix.length)}${suffix}`)).toBe(true);
    expect(isValidEmail(`${'a'.repeat(255 - suffix.length)}${suffix}`)).toBe(false);
  });
  test('contraseña que cumple la política', () => {
    expect(passwordProblems('Clave1234')).toEqual([]);
  });
  test('contraseña de 7 caracteres falla y de 8 pasa (valor límite)', () => {
    expect(passwordProblems('Clave12')).toContain('mínimo 8 caracteres');
    expect(passwordProblems('Clave123')).toEqual([]);
  });
  test('contraseña sin mayúscula, minúscula o número', () => {
    expect(passwordProblems('clave1234')).toContain('una mayúscula');
    expect(passwordProblems('CLAVE1234')).toContain('una minúscula');
    expect(passwordProblems('ClaveClave')).toContain('un número');
  });
  test('escapeHtml neutraliza etiquetas', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
  test('la cantidad máxima por producto es 10', () => {
    expect(MAX_QTY_PER_ITEM).toBe(10);
  });
});
