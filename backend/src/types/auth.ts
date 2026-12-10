import type { UserRole } from '../models/user.model.js';

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UserRole;
}
