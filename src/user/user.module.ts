import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { UserSchema, AppointmentSchema } from './entities/user.entity.js';
import { UserService } from './user.service.js';
import {
  UserController,
  AuthController,
  SessionGuard,
} from './user.controller.js';
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'User', schema: UserSchema },
      { name: 'Appointment', schema: AppointmentSchema },
    ]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => {
        const secret = c.getOrThrow<string>('JWT_SECRET');
        if (secret.length < 32)
          throw Error('Set JWT_SECRET to at least 32 random characters');
        return { secret, signOptions: { expiresIn: '2h' } };
      },
    }),
  ],
  controllers: [UserController, AuthController],
  providers: [UserService, SessionGuard],
})
export class UserModule {}
