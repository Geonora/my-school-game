export type Role = "TEACHER" | "STUDENT";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};
