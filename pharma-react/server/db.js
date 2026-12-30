import pg from 'pg';
import { mkdirSync, readFileSync } from 'node:fs';

mkdirSync('data/recipes', { recursive: true });
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/pharma' });
export const query = async (sql, params) => (await pool.query(sql, params)).rows;
export const initSchema = () => pool.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
