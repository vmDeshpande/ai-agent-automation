const {
  validateBody,
  validateQuery,
  validateParams,
} = require('../middleware/validate.middleware');
const {
  RegisterSchema,
  LoginSchema,
  TaskUpdateSchema,
  TaskApproveSchema,
  CreateWorkflowSchema,
  ObjectIdString,
} = require('../utils/validationSchemas');
const { z } = require('zod');

describe('validateBody middleware', () => {
  function makeRes() {
    return { status: jest.fn().mockReturnThis(), json: jest.fn() };
  }

  it('calls next() when body is valid', () => {
    const req = { body: { email: 'user@example.com', password: 'securePass123' } };
    const res = makeRes();
    const next = jest.fn();

    validateBody(LoginSchema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.body).toEqual({ email: 'user@example.com', password: 'securePass123' });
  });

  it('returns 400 when body is invalid', () => {
    const req = { body: { email: 'not-an-email', password: 'short' } };
    const res = makeRes();
    const next = jest.fn();

    validateBody(LoginSchema)(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalled();
  });

  it('strips unknown fields from body', () => {
    const req = { body: { email: 'user@example.com', password: 'securePass123', evil: 'data' } };
    const res = makeRes();
    const next = jest.fn();

    validateBody(LoginSchema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.body).not.toHaveProperty('evil');
  });
});

describe('validateQuery middleware', () => {
  it('calls next() when query is valid', () => {
    const schema = z.object({ page: z.coerce.number().min(1).optional() });
    const req = { query: { page: '2' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateQuery(schema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.query).toEqual({ page: 2 });
  });

  it('returns 400 when query is invalid', () => {
    const schema = z.object({ page: z.coerce.number().min(1) });
    const req = { query: { page: 'abc' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateQuery(schema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('validateParams middleware', () => {
  it('calls next() when params are valid', () => {
    const schema = z.object({ id: ObjectIdString });
    const req = { params: { id: '507f1f77bcf86cd799439011' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateParams(schema)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('returns 400 when params are invalid', () => {
    const schema = z.object({ id: ObjectIdString });
    const req = { params: { id: 'not-a-valid-id' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    validateParams(schema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toBe('invalid_id');
  });
});

describe('RegisterSchema', () => {
  it('accepts valid registration data', () => {
    const result = RegisterSchema.safeParse({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'securePass123',
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing email', () => {
    const result = RegisterSchema.safeParse({ password: 'securePass123' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid email format', () => {
    const result = RegisterSchema.safeParse({ email: 'not-an-email', password: 'securePass123' });
    expect(result.success).toBe(false);
  });

  it('rejects password shorter than 8 chars', () => {
    const result = RegisterSchema.safeParse({ email: 'john@example.com', password: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejects password longer than 72 chars (bcrypt limit)', () => {
    const result = RegisterSchema.safeParse({
      email: 'john@example.com',
      password: 'a'.repeat(73),
    });
    expect(result.success).toBe(false);
  });

  it('accepts empty name (optional)', () => {
    const result = RegisterSchema.safeParse({
      name: '',
      email: 'john@example.com',
      password: 'securePass123',
    });
    expect(result.success).toBe(true);
  });

  it('rejects name longer than 100 chars', () => {
    const result = RegisterSchema.safeParse({
      name: 'a'.repeat(101),
      email: 'john@example.com',
      password: 'securePass123',
    });
    expect(result.success).toBe(false);
  });

  it('strips unknown fields', () => {
    const result = RegisterSchema.safeParse({
      email: 'john@example.com',
      password: 'securePass123',
      isAdmin: true,
    });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('isAdmin');
  });
});

describe('LoginSchema', () => {
  it('accepts valid login data', () => {
    expect(LoginSchema.safeParse({ email: 'user@example.com', password: 'pass1234' }).success).toBe(
      true
    );
  });

  it('rejects missing password', () => {
    expect(LoginSchema.safeParse({ email: 'user@example.com' }).success).toBe(false);
  });

  it('rejects SQL injection attempt in email', () => {
    const result = LoginSchema.safeParse({
      email: "admin'; DROP TABLE users;--@example.com",
      password: 'pass1234',
    });
    expect(result.success).toBe(false);
  });
});

describe('TaskUpdateSchema', () => {
  it('accepts valid status', () => {
    expect(TaskUpdateSchema.safeParse({ status: 'completed' }).success).toBe(true);
  });

  it('rejects invalid status value', () => {
    const result = TaskUpdateSchema.safeParse({ status: 'malicious_status' });
    expect(result.success).toBe(false);
  });

  it('accepts valid fields', () => {
    expect(
      TaskUpdateSchema.safeParse({
        name: 'My Task',
        status: 'running',
        input: { key: 'value' },
        metadata: { foo: 'bar' },
      }).success
    ).toBe(true);
  });

  it('strips unknown fields', () => {
    const result = TaskUpdateSchema.safeParse({ evil_field: 'injected' });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('evil_field');
  });

  it('allows empty object (no updates)', () => {
    expect(TaskUpdateSchema.safeParse({}).success).toBe(true);
  });
});

describe('TaskApproveSchema', () => {
  it('accepts feedback as string', () => {
    expect(TaskApproveSchema.safeParse({ feedback: 'Looks good' }).success).toBe(true);
  });

  it('rejects feedback as object', () => {
    const result = TaskApproveSchema.safeParse({ feedback: { injected: true } });
    expect(result.success).toBe(false);
  });

  it('rejects feedback as array', () => {
    const result = TaskApproveSchema.safeParse({ feedback: ['injected'] });
    expect(result.success).toBe(false);
  });

  it('rejects feedback longer than 2000 chars', () => {
    const result = TaskApproveSchema.safeParse({ feedback: 'a'.repeat(2001) });
    expect(result.success).toBe(false);
  });

  it('allows no feedback', () => {
    expect(TaskApproveSchema.safeParse({}).success).toBe(true);
  });

  it('allows null feedback', () => {
    expect(TaskApproveSchema.safeParse({ feedback: null }).success).toBe(true);
  });
});

describe('CreateWorkflowSchema', () => {
  it('accepts valid workflow data', () => {
    expect(
      CreateWorkflowSchema.safeParse({
        name: 'My Workflow',
        description: 'A workflow description',
        agentId: '507f1f77bcf86cd799439011',
      }).success
    ).toBe(true);
  });

  it('rejects missing name', () => {
    const result = CreateWorkflowSchema.safeParse({ description: 'desc' });
    expect(result.success).toBe(false);
  });

  it('rejects empty name', () => {
    const result = CreateWorkflowSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects name longer than 200 chars', () => {
    const result = CreateWorkflowSchema.safeParse({ name: 'a'.repeat(201) });
    expect(result.success).toBe(false);
  });

  it('rejects invalid agentId format', () => {
    const result = CreateWorkflowSchema.safeParse({
      name: 'My Workflow',
      agentId: 'not-a-valid-id',
    });
    expect(result.success).toBe(false);
  });

  it('rejects description longer than 2000 chars', () => {
    const result = CreateWorkflowSchema.safeParse({ name: 'WF', description: 'a'.repeat(2001) });
    expect(result.success).toBe(false);
  });

  it('strips unknown fields', () => {
    const result = CreateWorkflowSchema.safeParse({ name: 'WF', evil: true });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('evil');
  });
});

describe('ObjectIdString', () => {
  it('accepts valid ObjectId', () => {
    expect(ObjectIdString.safeParse('507f1f77bcf86cd799439011').success).toBe(true);
  });

  it('rejects invalid ObjectId', () => {
    expect(ObjectIdString.safeParse('not-valid').success).toBe(false);
  });

  it('rejects non-string input', () => {
    expect(ObjectIdString.safeParse(123).success).toBe(false);
  });
});
