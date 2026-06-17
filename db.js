import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     Number(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'raja_coffee_shop',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Required for MySQL 8 caching_sha2_password over non-SSL connections (cPanel)
  ssl: false,
  insecureAuth: true,
});

export default pool;
