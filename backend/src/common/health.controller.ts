import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  constructor(private readonly database: DataSource) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    try {
      await this.database.query('SELECT 1 FROM sandbox_deals LIMIT 1');
      return { status: 'ready' };
    } catch {
      throw new ServiceUnavailableException('Database or migrations unavailable.');
    }
  }
}
