const { z } = require('zod');
const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TASK_STATUS_VALUES = [
  'pending',
  'running',
  'retrying',
  'failed',
  'completed',
  'pending_approval',
  'rejected',
];
const ALLOWED_UPDATE_FIELDS = ['name', 'status', 'input', 'metadata'];

const ObjectIdString = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'invalid_id',
});

const EmailSchema = z
  .string({ required_error: 'email_required' })
  .min(1, 'email_required')
  .max(254, 'email_too_long')
  .regex(EMAIL_REGEX, 'invalid_email_format');

const PasswordSchema = z
  .string({ required_error: 'password_required' })
  .min(8, 'password_too_short')
  .max(72, 'password_too_long');

const RegisterSchema = z.object({
  name: z.string().max(100, 'name_too_long').optional().or(z.literal('')),
  email: EmailSchema,
  password: PasswordSchema,
});

const LoginSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
});

const TaskUpdateSchema = z.object({
  name: z.string().max(200, 'name_too_long').optional(),
  status: z
    .enum(TASK_STATUS_VALUES, { errorMap: () => ({ message: 'invalid_status' }) })
    .optional(),
  input: z.record(z.any()).optional(),
  metadata: z.record(z.any()).optional(),
});

const TaskApproveSchema = z.object({
  feedback: z.string().max(2000, 'feedback_too_long').optional().nullable(),
});

const CreateWorkflowSchema = z.object({
  name: z
    .string({ required_error: 'name_required' })
    .min(1, 'name_required')
    .max(200, 'name_too_long'),
  description: z.string().max(2000, 'description_too_long').optional(),
  agentId: ObjectIdString.optional().nullable(),
  metadata: z.record(z.any()).optional(),
});

module.exports = {
  EMAIL_REGEX,
  TASK_STATUS_VALUES,
  ALLOWED_UPDATE_FIELDS,
  ObjectIdString,
  EmailSchema,
  PasswordSchema,
  RegisterSchema,
  LoginSchema,
  TaskUpdateSchema,
  TaskApproveSchema,
  CreateWorkflowSchema,
};
