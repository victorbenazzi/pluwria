import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const signupSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const contactListSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
});

export const contactSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(1, 'Phone is required').max(20),
});

export const fieldDefinitionSchema = z.object({
  field_name: z.string().min(1).max(50),
  field_type: z.enum(['text', 'number', 'date', 'boolean']),
  required: z.boolean().default(false),
});

export const aiAgentSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  model: z.string().default('gpt-4o-mini'),
  temperature: z.number().min(0).max(2).default(0.7),
  system_prompt: z.string().min(1, 'System prompt is required'),
  user_prompt_template: z.string().min(1, 'User prompt template is required'),
  style_rules: z.string().optional(),
});

export const campaignSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  list_id: z.string().uuid(),
  agent_id: z.string().uuid(),
  base_delay_seconds: z.number().int().min(5).default(10),
  jitter_min_seconds: z.number().int().min(0).default(0),
  jitter_max_seconds: z.number().int().min(0).default(7),
  max_per_minute: z.number().int().min(1).default(5),
  max_per_hour: z.number().int().min(1).default(100),
  sending_hours_start: z.string().default('09:00'),
  sending_hours_end: z.string().default('18:00'),
  sending_timezone: z.string().default('America/Sao_Paulo'),
});

export const campaignStepSchema = z.object({
  step_order: z.number().int().min(1),
  delay_after_seconds: z.number().int().min(0).default(86400),
  prompt_override: z.string().optional(),
});

export const optOutSchema = z.object({
  phone: z.string().min(1, 'Phone is required'),
  reason: z.string().optional(),
});
