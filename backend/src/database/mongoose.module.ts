import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({})
export class DatabaseModule {
  static forRoot(): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [
        MongooseModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => {
            const uri = configService.get<string>('MONGODB_URI');
            const dbName = configService.get<string>(
              'MONGODB_DB_NAME',
              'petlink_mongo',
            );

            // Si no hay URI definida y estamos en test, usamos una URI que no bloquee o dummy
            return {
              uri: uri || 'mongodb://localhost:27017/petlink_mongo',
              dbName,
              serverSelectionTimeoutMS: 2000,
              connectTimeoutMS: 2000,
              autoIndex: configService.get<string>('NODE_ENV') !== 'production',
            };
          },
        }),
      ],
      exports: [MongooseModule],
    };
  }
}
