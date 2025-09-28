const database = require('../database/connection');

class BaseModel {
  constructor(tableName) {
    this.tableName = tableName;
    this.db = database;
  }

  async findById(id) {
    try {
      const result = await this.db.get(`SELECT * FROM ${this.tableName} WHERE id = ?`, [id]);
      return result || null;
    } catch (error) {
      console.error(`Error finding ${this.tableName} by ID:`, error);
      throw error;
    }
  }

  async findAll(conditions = {}, limit = null, offset = 0) {
    try {
      let query = `SELECT * FROM ${this.tableName}`;
      const params = [];

      if (Object.keys(conditions).length > 0) {
        const whereClause = Object.keys(conditions).map(key => {
          params.push(conditions[key]);
          return `${key} = ?`;
        }).join(' AND ');
        query += ` WHERE ${whereClause}`;
      }

      query += ` ORDER BY created_at DESC`;

      if (limit) {
        query += ` LIMIT ? OFFSET ?`;
        params.push(limit, offset);
      }

      const results = await this.db.all(query, params);
      return results;
    } catch (error) {
      console.error(`Error finding all ${this.tableName}:`, error);
      throw error;
    }
  }

  async create(data) {
    try {
      const keys = Object.keys(data);
      const values = Object.values(data);
      const placeholders = keys.map(() => '?').join(', ');
      
      const query = `INSERT INTO ${this.tableName} (${keys.join(', ')}) VALUES (${placeholders})`;
      const result = await this.db.run(query, values);
      
      return await this.findById(result.id);
    } catch (error) {
      console.error(`Error creating ${this.tableName}:`, error);
      throw error;
    }
  }

  async update(id, data) {
    try {
      const keys = Object.keys(data);
      const values = Object.values(data);
      const setClause = keys.map(key => `${key} = ?`).join(', ');
      
      data.updated_at = new Date().toISOString();
      const query = `UPDATE ${this.tableName} SET ${setClause}, updated_at = ? WHERE id = ?`;
      
      await this.db.run(query, [...values, data.updated_at, id]);
      return await this.findById(id);
    } catch (error) {
      console.error(`Error updating ${this.tableName}:`, error);
      throw error;
    }
  }

  async delete(id) {
    try {
      const result = await this.db.run(`DELETE FROM ${this.tableName} WHERE id = ?`, [id]);
      return result.changes > 0;
    } catch (error) {
      console.error(`Error deleting from ${this.tableName}:`, error);
      throw error;
    }
  }

  async count(conditions = {}) {
    try {
      let query = `SELECT COUNT(*) as count FROM ${this.tableName}`;
      const params = [];

      if (Object.keys(conditions).length > 0) {
        const whereClause = Object.keys(conditions).map(key => {
          params.push(conditions[key]);
          return `${key} = ?`;
        }).join(' AND ');
        query += ` WHERE ${whereClause}`;
      }

      const result = await this.db.get(query, params);
      return result.count;
    } catch (error) {
      console.error(`Error counting ${this.tableName}:`, error);
      throw error;
    }
  }
}

module.exports = BaseModel;
