// Solo para las pruebas: la misma interfaz Db, pero con sql.js (SQLite en memoria, sin celular).
import initSqlJs from 'sql.js';

import type { Db, SqlValue } from './database';

export async function crearDbPrueba(): Promise<Db> {
  const SQL = await initSqlJs();
  const database = new SQL.Database();
  const getAll = <T>(sql: string, params: SqlValue[] = []): T[] => {
    const statement = database.prepare(sql);
    try {
      statement.bind(params);
      const rows: T[] = [];
      while (statement.step()) rows.push(statement.getAsObject() as T);
      return rows;
    } finally {
      statement.free();
    }
  };
  return {
    async execAsync(sql) {
      database.run(sql);
    },
    async runAsync(sql, params) {
      database.run(sql, params);
      return { changes: database.getRowsModified() };
    },
    async getAllAsync<T>(sql: string, params: SqlValue[]) {
      return getAll<T>(sql, params);
    },
    async getFirstAsync<T>(sql: string, params: SqlValue[]) {
      return getAll<T>(sql, params)[0] ?? null;
    },
    async withTransactionAsync(task) {
      database.run('BEGIN');
      try {
        await task();
        database.run('COMMIT');
      } catch (error) {
        database.run('ROLLBACK');
        throw error;
      }
    },
  };
}
