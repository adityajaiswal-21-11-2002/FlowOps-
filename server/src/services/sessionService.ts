import { login, getMe, register } from "../modules/auth/auth.service";
import { LoginSessionDto, RegisterAccountDto } from "../dto/sessionDto";

export async function createAccountSession(payload: RegisterAccountDto) {
  return register(payload);
}

export async function startSession(payload: LoginSessionDto) {
  return login(payload);
}

export async function fetchCurrentSession(userId: string) {
  return getMe(userId);
}
