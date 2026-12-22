import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  IsMongoId,
  IsArray,
  ArrayMaxSize,
  ArrayUnique,
  IsISO8601,
  ValidateIf,
} from 'class-validator';
const trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export class LoginDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
  @IsString() @Length(8, 72) @Matches(/^[^\0]+$/) password!: string;
}
export class CreateUserDto extends LoginDto {
  @trim() @IsString() @Length(2, 80) name!: string;
  @IsIn(['user', 'provider']) role: 'user' | 'provider' = 'user';
}
export class ProfileDto {
  @IsIn(['doctor', 'lawyer']) profession!: string;
  @trim() @Length(2, 500) qualifications!: string;
  @trim() @Length(2, 100) location!: string;
  @trim() @Length(2, 80) license!: string;
  @Matches(/^data:application\/pdf;base64,JVBER[A-Za-z0-9+/]+=*$/)
  paper!: string;
  @ValidateIf((_, v) => v !== undefined)
  @MaxLength(500000)
  @Matches(
    /^data:image\/(png;base64,iVBOR|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+=*$/,
  )
  photo?: string;
}
export class AvailabilityDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsISO8601({ strict: true }, { each: true })
  slots!: string[];
}
export class BookingDto {
  @IsMongoId() provider!: string;
  @IsISO8601({ strict: true }) slot!: string;
}
export class DecisionDto {
  @IsIn(['accepted', 'declined']) status!: string;
}
export class ReviewDto {
  @IsIn(['verified', 'rejected']) status!: string;
}
export class IdDto {
  @IsMongoId() id!: string;
}
export class SearchDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['doctor', 'lawyer'])
  profession?: string;
  @IsString() @MaxLength(80) q = '';
}
