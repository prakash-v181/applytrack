import User from '../models/User.js';
import { validateRegistrationInput } from '../validators/registration.js';
import { hashPassword } from './password.js';

const duplicateEmailResult = {
  ok: false,
  status: 409,
  error: { message: 'An account with this email already exists.' },
};

function safeUserProfile(user) {
  return {
    id: user.id ?? user._id?.toString?.(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

export function createRegistrationService({
  userModel = User,
  passwordHasher = hashPassword,
} = {}) {
  return async function registerUser(input) {
    const validation = validateRegistrationInput(input);

    if (!validation.isValid) {
      return {
        ok: false,
        status: 400,
        error: {
          message: 'Registration details are invalid.',
          fields: validation.errors,
        },
      };
    }

    const { name, email, password } = validation.value;

    try {
      const existingUser = await userModel.findOne({ email });
      if (existingUser) return duplicateEmailResult;

      const passwordHash = await passwordHasher(password);
      const createdUser = await userModel.create({ name, email, passwordHash });

      return {
        ok: true,
        status: 201,
        user: safeUserProfile(createdUser),
      };
    } catch (error) {
      if (isDuplicateKeyError(error)) return duplicateEmailResult;

      return {
        ok: false,
        status: 500,
        error: { message: 'Unable to create the account right now.' },
      };
    }
  };
}

export const registerUser = createRegistrationService();
