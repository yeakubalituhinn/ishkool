import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/queries.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUserRole?: 'ADMIN' | 'TEACHER' | 'STUDENT';
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'অননুমোদিত: অ্যাডমিন লগইন প্রয়োজন।' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'অননুমোদিত: খালি টোকেন।' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    if (decoded.email_verified !== true) {
      res.status(403).json({
        error: 'প্রবেশাধিকার নেই: অ্যাডমিন অ্যাক্সেসের জন্য ইমেইল ভেরিফিকেশন সম্পন্ন হতে হবে।',
      });
      return;
    }
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      typeof decoded.name === 'string' ? decoded.name : '',
      true,
    );
    if (!dbUser || dbUser.role !== 'ADMIN') {
      res.status(403).json({ error: 'প্রবেশাধিকার নেই: শুধুমাত্র অ্যাডমিন এই অপশন ব্যবহার করতে পারবেন।' });
      return;
    }
    req.dbUserRole = dbUser.role;
    next();
    return;
  } catch (error) {
    console.error('Error verifying admin token:', error);
    res.status(401).json({ error: 'অননুমোদিত: অবৈধ টোকেন।' });
    return;
  }
};

