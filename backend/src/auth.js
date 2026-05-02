const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('./config');

const TOKEN_EXPIRES_IN = '12h';

const createHttpError = (status, message, code = 'REQUEST_ERROR') => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const createToken = username =>
  jwt.sign(
    {
      sub: username,
      role: 'admin',
    },
    config.JWT_SECRET,
    { expiresIn: TOKEN_EXPIRES_IN }
  );

const verifyLogin = async (username, password) => {
  if (!config.ADMIN_PASSWORD_HASH) {
    throw createHttpError(500, 'Admin password hash is not configured', 'AUTH_NOT_CONFIGURED');
  }

  const usernameMatches = username === config.ADMIN_USERNAME;
  const passwordMatches = await bcrypt.compare(password || '', config.ADMIN_PASSWORD_HASH);

  if (!usernameMatches || !passwordMatches) {
    throw createHttpError(401, 'Usuario o contraseña incorrectos', 'INVALID_CREDENTIALS');
  }

  return {
    token: createToken(username),
    user: { username },
  };
};

const requireAuth = (req, res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(createHttpError(401, 'Token requerido', 'AUTH_REQUIRED'));
  }

  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    req.user = {
      username: payload.sub,
      role: payload.role,
    };
    return next();
  } catch (error) {
    return next(createHttpError(401, 'Sesión expirada. Inicia sesión otra vez.', 'INVALID_TOKEN'));
  }
};

module.exports = {
  createHttpError,
  requireAuth,
  verifyLogin,
};
