/**
 * @file admin.ts
 * @description 管理员认证 API
 */
import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { encrypt, decrypt } from '../services/crypto.js';

const prisma = new PrismaClient();
const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'lianghua-admin-secret-2026';
const TOKEN_EXPIRY = '24h';

function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string };
  } catch {
    return null;
  }
}

// 中间件: 验证管理员
export async function adminAuth(req: Request, res: Response, next: Function) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ code: 1, message: '未登录' });
  }
  const token = authHeader.slice(7);
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ code: 1, message: 'Token无效或已过期' });
  }
  const user = await prisma.adminUser.findFirst();
  if (!user) {
    return res.status(401).json({ code: 1, message: '管理员不存在' });
  }
  (req as any).adminUser = user;
  next();
}

/**
 * POST /api/v1/admin/login
 * 登录或设置密码
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ code: 1, message: '密码至少6位' });
    }

    let user = await prisma.adminUser.findFirst();
    
    if (!user) {
      // 首次: 创建管理员
      const passwordHash = await bcrypt.hash(password, 10);
      user = await prisma.adminUser.create({
        data: { passwordHash },
      });
      const token = generateToken(user.id);
      return res.json({ code: 0, data: { token, isFirstLogin: true } });
    }

    // 验证密码
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ code: 1, message: '密码错误' });
    }

    const token = generateToken(user.id);
    res.json({ code: 0, data: { token, isFirstLogin: false } });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/admin/system-password/status
 * 检查系统密码是否已设置
 */
router.get('/system-password/status', async (req: Request, res: Response) => {
  try {
    const config = await prisma.config.findUnique({
      where: { key: 'system_password' },
    });
    res.json({ code: 0, data: { hasPassword: !!config } });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/admin/system-password
 * 设置或验证系统密码
 */
router.post('/system-password', async (req: Request, res: Response) => {
  try {
    const { password, verifyOnly } = req.body;
    
    const config = await prisma.config.findUnique({
      where: { key: 'system_password' },
    });
    
    if (!config || verifyOnly) {
      // 设置密码
      if (!password || password.length < 6) {
        return res.status(400).json({ code: 1, message: '密码至少6位' });
      }
      
      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.config.upsert({
        where: { key: 'system_password' },
        create: { key: 'system_password', value: { hash: passwordHash } },
        update: { value: { hash: passwordHash } },
      });
      
      return res.json({ code: 0, message: '系统密码已设置' });
    } else {
      // 验证密码
      const hash = (config.value as any).hash;
      const valid = await bcrypt.compare(password, hash);
      if (!valid) {
        return res.status(401).json({ code: 1, message: '密码错误' });
      }
      return res.json({ code: 0, message: '验证成功' });
    }
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/admin/change-password
 * 修改密码
 */
router.post('/change-password', adminAuth, async (req: Request, res: Response) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = (req as any).adminUser;

    if (newPassword.length < 6) {
      return res.status(400).json({ code: 1, message: '新密码至少6位' });
    }

    const valid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ code: 1, message: '原密码错误' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ code: 0, message: '密码修改成功' });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/admin/check
 * 检查是否已设置密码
 */
router.get('/check', async (req: Request, res: Response) => {
  try {
    const user = await prisma.adminUser.findFirst();
    res.json({ code: 0, data: { hasPassword: !!user } });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

export default router;
