const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedFields = new Set(['name', 'email', 'password']);
const maximumNameLength = 80;
const maximumEmailLength = 254;
const minimumPasswordCharacters = 12;
const maximumPasswordBytes = 72;

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidEmail(email) {
  return typeof email === 'string'
    && email.length <= maximumEmailLength
    && emailPattern.test(email);
}

export function getPasswordValidationError(password) {
  if (typeof password !== 'string') return 'Password is required.';

  const passwordCharacters = Array.from(password).length;
  const passwordBytes = Buffer.byteLength(password, 'utf8');

  if (passwordCharacters < minimumPasswordCharacters) {
    return `Password must be at least ${minimumPasswordCharacters} characters.`;
  }

  if (passwordBytes > maximumPasswordBytes) {
    return `Password must be no more than ${maximumPasswordBytes} UTF-8 bytes.`;
  }

  return null;
}

export function validateRegistrationInput(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return {
      isValid: false,
      errors: { body: 'Provide registration details as a JSON object.' },
    };
  }

  const errors = {};

  const hasUnexpectedFields = Object.keys(input).some((field) => !allowedFields.has(field));
  if (hasUnexpectedFields) {
    errors.body = 'Only name, email, and password fields are accepted.';
  }

  let name;
  if (typeof input.name !== 'string') {
    errors.name = 'Name is required.';
  } else {
    name = input.name.trim();
    if (name.length === 0) {
      errors.name = 'Name is required.';
    } else if (Array.from(name).length > maximumNameLength) {
      errors.name = `Name must be ${maximumNameLength} characters or fewer.`;
    }
  }

  let email;
  if (typeof input.email !== 'string') {
    errors.email = 'A valid email address is required.';
  } else {
    email = normalizeEmail(input.email);
    if (!isValidEmail(email)) {
      errors.email = 'A valid email address is required.';
    }
  }

  const passwordError = getPasswordValidationError(input.password);
  if (passwordError) errors.password = passwordError;

  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors };
  }

  return {
    isValid: true,
    errors: {},
    value: { name, email, password: input.password },
  };
}
