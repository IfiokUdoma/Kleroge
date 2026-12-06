import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { RefreshToken } from './entities/refresh-token.entity';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    UsersModule, 
    PassportModule.register({ defaultStrategy: 'jwt' }), 
    TypeOrmModule.forFeature([RefreshToken]),
    JwtModule.registerAsync({ 
      imports: [ConfigModule], 
      inject: [ConfigService], 
      useFactory: (c: ConfigService) => ({ 
        secret: c.get('jwt.accessSecret'), 
        signOptions: { expiresIn: c.get('jwt.accessExpiresIn') } 
      }) 
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
