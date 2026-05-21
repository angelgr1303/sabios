export interface Login {
  email: string;
  password: string;
}

export function emptyLogin(): Login {
  return { email: '', password: '' };
}
