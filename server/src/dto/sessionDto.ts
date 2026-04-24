export interface RegisterAccountDto {
  email: string;
  password: string;
  full_name: string;
}

export interface LoginSessionDto {
  email: string;
  password: string;
}
