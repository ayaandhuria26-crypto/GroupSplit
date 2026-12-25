// Scripts on a page can't read who is signed in. Online, the cookie only travels encrypted.
export const SESSION_COOKIE = { httpOnly: true, secure: process.env.NODE_ENV === "production" };
