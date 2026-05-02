require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = process.env.PORT || 3000;
const PUBLIC_APP_URL = process.env.PUBLIC_APP_URL || (NODE_ENV === 'production' ? 'https://farm.fgjose.com' : 'http://localhost:5173');
const PUBLIC_API_URL = process.env.PUBLIC_API_URL || (NODE_ENV === 'production' ? 'https://api.fgjose.com' : `http://localhost:${PORT}`);
const DEVICE_MODE = process.env.DEVICE_MODE || 'demo';
const DEVICE_BASE = process.env.DEVICE_BASE || '';
const JWT_SECRET = process.env.JWT_SECRET || 'replace-me-before-production';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || '';

module.exports = {
  NODE_ENV,
  PORT,
  PUBLIC_APP_URL,
  PUBLIC_API_URL,
  DEVICE_MODE,
  DEVICE_BASE,
  JWT_SECRET,
  ADMIN_USERNAME,
  ADMIN_PASSWORD_HASH,
};
