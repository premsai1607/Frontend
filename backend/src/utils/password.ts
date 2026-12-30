import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

// A real bcrypt hash of a random value, compared against when no account matches.
const DUMMY_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, SALT_ROUNDS);

export const hashPassword = (password: string) => bcrypt.hash(password, SALT_ROUNDS);

export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash);

/** Takes the same time whether or not the account exists. */
export const verifyPasswordTimingSafe = async (password: string, hash: string | undefined | null) => {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return Boolean(hash) && ok;
};
