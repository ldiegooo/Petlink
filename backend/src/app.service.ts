import { Injectable } from '@nestjs/common';

export interface HealthCheckResponse {
  status: 'ok';
  service: 'petlink-backend';
  timestamp: string;
}

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'petlink-backend',
      timestamp: new Date().toISOString(),
    };
  }
}
