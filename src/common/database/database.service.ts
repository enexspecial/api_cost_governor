import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class DatabaseService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseService.name);
  private supabase: SupabaseClient;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.initializeConnection();
  }

  private async initializeConnection() {
    try {
      const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
      const supabaseKey = this.configService.get<string>('SUPABASE_SERVICE_KEY');

      if (!supabaseUrl || !supabaseKey) {
        throw new Error('Missing Supabase configuration');
      }

      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });

      // Test connection
      const { data, error } = await this.supabase
        .from('api_requests')
        .select('count')
        .limit(1);

      if (error) {
        this.logger.warn('Database connection test failed, but continuing...', error.message);
      } else {
        this.logger.log('✅ Database connection established successfully');
      }
    } catch (error) {
      this.logger.error('Failed to initialize database connection', error);
      throw error;
    }
  }

  getClient(): SupabaseClient {
    if (!this.supabase) {
      throw new Error('Database not initialized');
    }
    return this.supabase;
  }

  async query<T = any>(query: string, params?: any[]): Promise<T[]> {
    try {
      const { data, error } = await this.supabase.rpc('exec_sql', {
        query_text: query,
        query_params: params || [],
      });

      if (error) {
        throw new Error(`Database query failed: ${error.message}`);
      }

      return data || [];
    } catch (error) {
      this.logger.error('Database query failed', error);
      throw error;
    }
  }

  async insert<T = any>(table: string, data: any): Promise<T> {
    try {
      const { data: result, error } = await this.supabase
        .from(table)
        .insert(data)
        .select()
        .single();

      if (error) {
        throw new Error(`Insert failed: ${error.message}`);
      }

      return result;
    } catch (error) {
      this.logger.error(`Insert into ${table} failed`, error);
      throw error;
    }
  }

  async update<T = any>(table: string, data: any, conditions: any): Promise<T[]> {
    try {
      let query = this.supabase.from(table).update(data);

      // Apply conditions
      Object.entries(conditions).forEach(([key, value]) => {
        query = query.eq(key, value);
      });

      const { data: result, error } = await query.select();

      if (error) {
        throw new Error(`Update failed: ${error.message}`);
      }

      return result || [];
    } catch (error) {
      this.logger.error(`Update on ${table} failed`, error);
      throw error;
    }
  }

  async delete(table: string, conditions: any): Promise<number> {
    try {
      let query = this.supabase.from(table).delete();

      // Apply conditions
      Object.entries(conditions).forEach(([key, value]) => {
        query = query.eq(key, value);
      });

      const { count, error } = await query;

      if (error) {
        throw new Error(`Delete failed: ${error.message}`);
      }

      return count || 0;
    } catch (error) {
      this.logger.error(`Delete from ${table} failed`, error);
      throw error;
    }
  }

  async select<T = any>(table: string, columns?: string[], conditions?: any): Promise<T[]> {
    try {
      let query = this.supabase.from(table);

      if (columns && columns.length > 0) {
        query = query.select(columns.join(','));
      } else {
        query = query.select('*');
      }

      // Apply conditions
      if (conditions) {
        Object.entries(conditions).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(`Select failed: ${error.message}`);
      }

      return data || [];
    } catch (error) {
      this.logger.error(`Select from ${table} failed`, error);
      throw error;
    }
  }

  async count(table: string, conditions?: any): Promise<number> {
    try {
      let query = this.supabase.from(table).select('*', { count: 'exact', head: true });

      // Apply conditions
      if (conditions) {
        Object.entries(conditions).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      const { count, error } = await query;

      if (error) {
        throw new Error(`Count failed: ${error.message}`);
      }

      return count || 0;
    } catch (error) {
      this.logger.error(`Count on ${table} failed`, error);
      throw error;
    }
  }
}
