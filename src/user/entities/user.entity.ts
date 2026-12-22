import { Schema, type InferSchemaType } from 'mongoose';
export const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ['admin', 'user', 'provider'] },
    profession: String,
    qualifications: String,
    location: String,
    license: String,
    status: String,
    slots: [String],
    photo: String,
    paper: { type: String, select: false },
  },
  { timestamps: true },
);
export type User = InferSchemaType<typeof UserSchema>;
export const AppointmentSchema = new Schema(
  {
    provider: String,
    citizen: String,
    client: String,
    professional: String,
    slot: String,
    status: String,
  },
  { timestamps: true },
);
AppointmentSchema.index(
  { provider: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'accepted'] } },
  },
);
export type Appointment = InferSchemaType<typeof AppointmentSchema>;
