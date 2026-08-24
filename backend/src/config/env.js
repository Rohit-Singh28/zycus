const z = require('zod');
require('dotenv').config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required').default('postgresql://postgres:postgres@localhost:5432/postgres?sslmode=disable'),
  DIRECT_URL: z.string().min(1, 'DIRECT_URL is required').default('postgresql://postgres:postgres@localhost:5432/postgres?sslmode=disable'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters').default('local-dev-only-secret-key'),
  LITELLM_BASE_URL: z.string().url().optional().or(z.literal('')),
  LITELLM_API_KEY: z.string().optional().or(z.literal('')),
  LITELLM_MODEL: z.string().min(1).default('qwen-cursor'),
  LITELLM_PRODUCT: z.string().min(1).default('PC1'),
});

const env = envSchema.safeParse(process.env);

if (!env.success) {
  const issues = env.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

module.exports = env.data;
