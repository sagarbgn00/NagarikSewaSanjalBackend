import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model, type HydratedDocument } from 'mongoose';
import { hash, compare } from 'bcryptjs';
import type { User, Appointment } from './entities/user.entity.js';
import type {
  LoginDto,
  CreateUserDto,
  SearchDto,
  BookingDto,
  ProfileDto,
} from './dto/create-user.dto.js';
export type Actor = HydratedDocument<User>;
async function unique<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (e) {
    if ((e as { code: number }).code === 11000)
      throw new ConflictException('Email or appointment already taken');
    throw e;
  }
}
function future(s: string) {
  const date = new Date(s);
  if (!s.endsWith('Z') || !(date.getTime() > Date.now()))
    throw new BadRequestException('Choose a future UTC time');
  return date.toISOString();
}
@Injectable()
export class UserService {
  constructor(
    @InjectModel('User') readonly users: Model<User>,
    @InjectModel('Appointment') readonly bookings: Model<Appointment>,
    private jwt: JwtService,
  ) {}
  async onModuleInit() {
    await Promise.all([this.users.init(), this.bookings.init()]);
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(),
      password = process.env.ADMIN_PASSWORD;
    if (email && password) {
      const existing = await this.users.findOne({ email });
      if (existing && existing.role !== 'admin')
        throw Error('Admin email already registered');
      if (!existing) {
        if (password.length < 12 || Buffer.byteLength(password) > 72)
          throw Error('Invalid admin password length');
        await this.users.create({
          email,
          password: await hash(password, 12),
          name: 'Administrator',
          role: 'admin',
        });
      }
    }
  }
  async register(d: CreateUserDto) {
    if (Buffer.byteLength(d.password) > 72)
      throw new BadRequestException('Password exceeds 72 bytes');
    if (await this.users.exists({ email: d.email }))
      throw new ConflictException('Email already registered');
    const { _id, email, name, role } = await unique(
      this.users.create({ ...d, password: await hash(d.password, 12) }),
    );
    return { _id, email, name, role };
  }
  async login(d: LoginDto) {
    const u = await this.users.findOne({ email: d.email }).select('+password');
    if (
      !u ||
      Buffer.byteLength(d.password) > 72 ||
      !(await compare(d.password, u.password))
    )
      throw new UnauthorizedException();
    return { accessToken: this.jwt.sign({ sub: u.id }), role: u.role };
  }
  async actor(header?: string) {
    try {
      if (!header?.startsWith('Bearer ')) throw Error();
      const { sub } = this.jwt.verify(header.slice(7));
      return await this.users.findById(sub).orFail();
    } catch {
      throw new UnauthorizedException();
    }
  }
  profile(u: Actor, d: ProfileDto) {
    if (
      Buffer.from(d.paper.split(',')[1], 'base64').subarray(0, 5).toString() !==
      '%PDF-'
    )
      throw new BadRequestException('Expected PDF');
    return this.users.findByIdAndUpdate(
      u.id,
      { $set: { ...d, status: 'pending' } },
      { returnDocument: 'after' },
    );
  }
  availability(u: Actor, slots: string[]) {
    return this.users.findByIdAndUpdate(
      u.id,
      { slots: [...new Set(slots.map(future))].sort() },
      { returnDocument: 'after' },
    );
  }
  async search(d: SearchDto) {
    const list = await this.users
      .find(
        {
          role: 'provider',
          status: 'verified',
          ...(d.profession ? { profession: d.profession } : {}),
        },
        'name profession qualifications location photo slots',
      )
      .lean();
    const busy = await this.bookings.find(
      { status: { $ne: 'declined' }, slot: { $gt: new Date().toISOString() } },
      'provider slot',
    );
    const taken = new Set(busy.map((b) => b.provider + b.slot!));
    return list
      .filter((p) =>
        [p.name, p.location, p.qualifications]
          .join(' ')
          .toLowerCase()
          .includes(d.q.toLowerCase()),
      )
      .map((p) => ({
        ...p,
        slots: p.slots.filter(
          (s) => Date.parse(s) > Date.now() && !taken.has(String(p._id) + s),
        ),
      }));
  }
  async book(u: Actor, d: BookingDto) {
    const slot = future(d.slot);
    const p = await this.users.findOne({
      _id: d.provider,
      role: 'provider',
      status: 'verified',
      slots: slot,
    });
    if (!p) throw new ConflictException('Unavailable');
    return unique(
      this.bookings.create({
        provider: p.id,
        professional: p.name,
        citizen: u.id,
        client: u.name,
        slot,
        status: 'pending',
      }),
    );
  }
  async decide(u: Actor, id: string, status: string) {
    if (u.status !== 'verified') throw new ForbiddenException();
    const b = await this.bookings.findOneAndUpdate(
      {
        _id: id,
        provider: u.id,
        status: 'pending',
        slot: { $gt: new Date().toISOString() },
      },
      { status },
      { returnDocument: 'after' },
    );
    if (!b) throw new ConflictException();
    return b;
  }
}
