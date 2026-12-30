declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth for app users. */
      user?: {
        id: string;
        username: string;
      };
      /** Set by requireAdmin for admin-panel staff. */
      admin?: {
        id: string;
        email: string;
      };
    }
  }
}

export {};
