import User from '../models/User.js';
import { getPasswordValidationError, isValidEmail, normalizeEmail } from '../validators/registration.js';
import { verifyPassword } from './password.js';

function authenticationError() {
  return {
    ok: false,
    status: 401,
    error: { message: 'Email or password is incorrect.' },
  };
}

function safeUserProfile(user) {
  return {
    id: user.id ?? user._id?.toString?.(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export function createLoginService({ userModel = User, passwordVerifier = verifyPassword } = {}) {
  return async function login(input) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      return authenticationError();
    }

    const hasUnexpectedFields = Object.keys(input).some((field) => !['email', 'password'].includes(field));
    const email = normalizeEmail(input.email);
    const passwordError = getPasswordValidationError(input.password);

    if (hasUnexpectedFields || !isValidEmail(email) || passwordError) {
      return authenticationError();
    }

    try {
      const userQuery = userModel.findOne({ email });
      const user = await userQuery.select('+passwordHash');
      if (!user) return authenticationError();

      let passwordMatches;
      try {
        passwordMatches = await passwordVerifier(input.password, user.passwordHash);
      } catch {
        return authenticationError();
      }

      if (!passwordMatches) return authenticationError();

      return {
        ok: true,
        status: 200,
        user: safeUserProfile(user),
      };
    } catch {
      return {
        ok: false,
        status: 500,
        error: { message: 'Unable to sign in right now.' },
      };
    }
  };
}

export const loginUser = createLoginService();
