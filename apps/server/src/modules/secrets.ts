/**
 * @file secrets.ts
 * @description 密钥管理 API
 */
import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { encrypt, decrypt } from '../services/crypto.js';
import { adminAuth } from './admin.js';

const prisma = new PrismaClient();
const router = Router();

// 所有密钥管理接口都需要管理员权限
router.use(adminAuth);

/**
 * GET /api/v1/secrets
 * 获取所有密钥列表 (不解密值)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const secrets = await prisma.secret.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      code: 0,
      data: secrets.map(s => ({
        id: s.id,
        key: s.key,
        description: s.description,
        updatedAt: s.updatedAt,
        hasValue: !!s.value,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * GET /api/v1/secrets/:key
 * 获取指定密钥 (解密值)
 */
router.get('/:key', async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const secret = await prisma.secret.findUnique({
      where: { key },
    });
    
    if (!secret) {
      return res.status(404).json({ code: 1, message: '密钥不存在' });
    }

    let decryptedValue = null;
    if (secret.value) {
      // 从请求头获取解密密码 (前端会用 token 派生密码)
      // 这里简化: 用固定派生密码 + master password
      // 实际应该前端传解密密钥
      decryptedValue = '[已加密，请使用前端查看]';
    }

    res.json({
      code: 0,
      data: {
        id: secret.id,
        key: secret.key,
        description: secret.description,
        value: decryptedValue,
        updatedAt: secret.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/secrets
 * 创建或更新密钥
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { key, value, description } = req.body;
    
    if (!key || !value) {
      return res.status(400).json({ code: 1, message: 'key 和 value 必填' });
    }

    // 检查是否已存在
    const existing = await prisma.secret.findUnique({ where: { key } });
    
    if (existing) {
      // 更新
      await prisma.secret.update({
        where: { key },
        data: { value: encrypt(value, key), description },
      });
    } else {
      // 创建
      await prisma.secret.create({
        data: { key, value: encrypt(value, key), description },
      });
    }

    res.json({ code: 0, message: '密钥保存成功' });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * DELETE /api/v1/secrets/:key
 * 删除密钥
 */
router.delete('/:key', async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    await prisma.secret.delete({ where: { key } });
    res.json({ code: 0, message: '密钥已删除' });
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

/**
 * POST /api/v1/secrets/decrypt
 * 解密指定密钥 (需要提供密钥名称)
 */
router.post('/decrypt', async (req: Request, res: Response) => {
  try {
    const { key, password } = req.body;
    
    const secret = await prisma.secret.findUnique({ where: { key } });
    if (!secret || !secret.value) {
      return res.status(404).json({ code: 1, message: '密钥不存在' });
    }

    try {
      const decrypted = decrypt(secret.value, password || key);
      res.json({ code: 0, data: { value: decrypted } });
    } catch {
      res.status(400).json({ code: 1, message: '解密失败，密码错误' });
    }
  } catch (error: any) {
    res.status(500).json({ code: 1, message: error.message });
  }
});

export default router;
