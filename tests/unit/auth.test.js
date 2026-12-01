const { createStore } = require('../../src/store');
const { createAuthService, MAX_FAILED } = require('../../src/services/auth');

let store;
let auth;
beforeEach(() => {
  store = createStore();
  auth = createAuthService(store);
});

describe('CP-F01 / CP-F02 Registro de clientes', () => {
  test('CP-F01: registro con datos válidos crea la cuenta', () => {
    const user = auth.register({ email: 'Ana@Correo.com', password: 'Clave1234', name: 'Ana' });
    expect(user).toMatchObject({ email: 'ana@correo.com', role: 'cliente' });
    expect(user.passwordHash).toBeUndefined();
  });
  test('CP-F02: correo sin arroba se rechaza y no crea cuenta', () => {
    expect(() => auth.register({ email: 'anacorreo.com', password: 'Clave1234' })).toThrow(/formato válido/);
    expect(store.users.size).toBe(0);
  });
  test('contraseña débil se rechaza', () => {
    expect(() => auth.register({ email: 'a@b.com', password: '1234' })).toThrow(/requiere/);
  });
  test('correo duplicado se rechaza', () => {
    auth.register({ email: 'a@b.com', password: 'Clave1234' });
    expect(() => auth.register({ email: 'A@B.com', password: 'Clave1234' })).toThrow(/Ya existe/);
  });
  test('la contraseña se guarda con hash y sal', () => {
    auth.register({ email: 'a@b.com', password: 'Clave1234' });
    const stored = [...store.users.values()][0];
    expect(stored.passwordHash).not.toContain('Clave1234');
    expect(stored.salt).toHaveLength(32);
  });
  test('el nombre se guarda escapado', () => {
    const user = auth.register({ email: 'a@b.com', password: 'Clave1234', name: '<b>x</b>' });
    expect(user.name).toBe('&lt;b&gt;x&lt;/b&gt;');
  });
});

describe('Inicio de sesión', () => {
  beforeEach(() => auth.register({ email: 'a@b.com', password: 'Clave1234' }));
  test('credenciales correctas devuelven token', () => {
    const { token } = auth.login({ email: 'a@b.com', password: 'Clave1234' });
    expect(auth.authenticate(token).email).toBe('a@b.com');
  });
  test('credenciales incorrectas se rechazan', () => {
    expect(() => auth.login({ email: 'a@b.com', password: 'otra' })).toThrow(/incorrectos/);
  });
  test('la cuenta se bloquea tras los intentos fallidos permitidos', () => {
    for (let i = 0; i < MAX_FAILED; i++) {
      expect(() => auth.login({ email: 'a@b.com', password: 'mala' })).toThrow();
    }
    expect(() => auth.login({ email: 'a@b.com', password: 'Clave1234' })).toThrow(/bloqueada/);
  });
  test('un token desconocido no autentica', () => {
    expect(() => auth.authenticate('inventado')).toThrow(/iniciar sesión/);
  });
});
