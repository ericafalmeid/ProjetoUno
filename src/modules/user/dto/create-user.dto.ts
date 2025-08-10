import { IsString, IsEmail, IsNotEmpty, MinLength } from 'class-validator';
export class CreateUserDto {
  @IsNotEmpty({ message: 'The name cannot be empty.' })
  @IsString()
  @MinLength(3, { message: 'Name must contain a minimum of 3 characters.' })
  name: string;

  @IsNotEmpty({ message: 'Email must not be empty.' })
  @IsEmail({}, { message: 'Invalid email format.' })
  email: string;

  @IsNotEmpty({ message: 'Password must not be empty.' })
  @IsString()
  @MinLength(8, { message: 'Password must contain a minimum of 8 characters.' })
  password: string;
}
