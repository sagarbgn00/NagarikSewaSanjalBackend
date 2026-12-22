import {
  Injectable,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  NotFoundException,
  HttpCode,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Throttle } from '@nestjs/throttler';
import { UserService, type Actor } from './user.service.js';
import {
  CreateUserDto,
  LoginDto,
  ProfileDto,
  AvailabilityDto,
  IdDto,
  DecisionDto,
  ReviewDto,
  BookingDto,
  SearchDto,
} from './dto/create-user.dto.js';
const Role = Reflector.createDecorator<string>();
const Me = createParamDecorator(
  (_, ctx) => ctx.switchToHttp().getRequest().actor,
);
@Injectable()
export class SessionGuard {
  constructor(
    private service: UserService,
    private reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.actor = await this.service.actor(req.headers.authorization);
    const role = this.reflector.get(Role, ctx.getHandler());
    if (role && role !== req.actor.role) throw new ForbiddenException();
    return true;
  }
}
@Controller()
@Throttle({ default: { limit: 10, ttl: 60000 } })
export class AuthController {
  constructor(private service: UserService) {}
  @Post('users/register') register(@Body() d: CreateUserDto) {
    return this.service.register(d);
  }
  @Post('auth/login') @HttpCode(200) login(@Body() d: LoginDto) {
    return this.service.login(d);
  }
}
@Controller()
@UseGuards(SessionGuard)
export class UserController {
  constructor(private service: UserService) {}
  @Get('users/me') me(@Me() u: Actor) {
    return u;
  }
  @Get('users') @Role('admin') users() {
    return this.service.users.find().select('-photo');
  }
  @Get('users/:id/document') @Role('admin') async paper(@Param() d: IdDto) {
    const p = await this.service.users.findById(d.id).select('+paper');
    if (!p?.paper) throw new NotFoundException();
    return { paper: p.paper };
  }
  @Patch('users/:id/review') @Role('admin') async review(
    @Param() d: IdDto,
    @Body() body: ReviewDto,
  ) {
    const p = await this.service.users.findOneAndUpdate(
      {
        _id: d.id,
        role: 'provider',
        status: 'pending',
        paper: { $exists: true },
      },
      { status: body.status },
      { returnDocument: 'after' },
    );
    if (!p) throw new NotFoundException();
    return p;
  }
  @Patch('providers/me') @Role('provider') profile(
    @Me() u: Actor,
    @Body() d: ProfileDto,
  ) {
    return this.service.profile(u, d);
  }
  @Patch('providers/availability') @Role('provider') slots(
    @Me() u: Actor,
    @Body() d: AvailabilityDto,
  ) {
    return this.service.availability(u, d.slots);
  }
  @Get('providers') search(@Query() d: SearchDto) {
    return this.service.search(d);
  }
  @Post('appointments') @Role('user') book(
    @Me() u: Actor,
    @Body() d: BookingDto,
  ) {
    return this.service.book(u, d);
  }
  @Get('appointments') list(@Me() u: Actor) {
    return this.service.bookings
      .find(
        u.role === 'admin'
          ? {}
          : u.role === 'provider'
            ? { provider: u.id }
            : { citizen: u.id },
      )
      .sort({ slot: 1 });
  }
  @Patch('appointments/:id') @Role('provider') decide(
    @Me() u: Actor,
    @Param() d: IdDto,
    @Body() b: DecisionDto,
  ) {
    return this.service.decide(u, d.id, b.status);
  }
}
