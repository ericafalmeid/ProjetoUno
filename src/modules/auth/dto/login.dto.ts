import { IsString, IsNotEmpty } from 'class-validator';

export class LoginDto {
  @IsNotEmpty({ message: 'Name must not be empty.' })
  @IsString()
  name: string;

  @IsNotEmpty({ message: 'Password must not be empty.' })
  @IsString()
  password: string;
}
