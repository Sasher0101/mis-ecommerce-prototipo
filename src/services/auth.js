const crypto = require('crypto');
const { AppError } = require('../errors');
const { isValidEmail, passwordProblems, escapeHtml } = require('../validators');

const MAX_FAILED = 5;

function hash(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function createAuthService(store) {
  function register({ email, password, name }) {
    if (!isValidEmail(email)) throw new AppError(400, 'EMAIL_INVALIDO', 'El correo no tiene un formato válido');
    const problems = passwordProblems(password);
    if (problems.length) {
      throw new AppError(400, 'PASSWORD_DEBIL', `La contraseña requiere: ${problems.join(', ')}`);
    }
    const key = email.toLowerCase();
    if ([...store.users.values()].some((u) => u.email === key)) {
      throw new AppError(409, 'CORREO_DUPLICADO', 'Ya existe una cuenta con ese correo');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: store.seq.user++,
      email: key,
      name: escapeHtml(name || key.split('@')[0]),
      role: 'cliente',
      salt,
      passwordHash: hash(password, salt)
    };
    store.users.set(user.id, user);
    return publicUser(user);
  }

  function login({ email, password }) {
    const key = String(email || '').toLowerCase();
    if ((store.failedLogins.get(key) || 0) >= MAX_FAILED) {
      throw new AppError(429, 'CUENTA_BLOQUEADA', 'Demasiados intentos fallidos; cuenta bloqueada');
    }
    const user = [...store.users.values()].find((u) => u.email === key);
    const ok = user && hash(String(password || ''), user.salt) === user.passwordHash;
    if (!ok) {
      store.failedLogins.set(key, (store.failedLogins.get(key) || 0) + 1);
      throw new AppError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos');
    }
    store.failedLogins.delete(key);
    const token = crypto.randomBytes(24).toString('hex');
    store.tokens.set(token, user.id);
    return { token, user: publicUser(user) };
  }

  function authenticate(token) {
    const id = store.tokens.get(token);
    const user = id && store.users.get(id);
    if (!user) throw new AppError(401, 'NO_AUTENTICADO', 'Se requiere iniciar sesión');
    return user;
  }

  function createAdmin(email, password) {
    const user = register({ email, password, name: 'Administrador' });
    store.users.get(user.id).role = 'admin';
    return { ...user, role: 'admin' };
  }

  return { register, login, authenticate, createAdmin };
}

function publicUser(u) {
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

module.exports = { createAuthService, MAX_FAILED };
