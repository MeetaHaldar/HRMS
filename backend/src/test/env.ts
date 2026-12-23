// Loaded by Jest before any test module: deterministic, non-secret test config.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST ?? "mongodb://127.0.0.1:27017/hrms_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-test-access-secret-0001";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-test-refresh-secret-01";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.LOG_LEVEL = "silent";
process.env.AUTH_RATE_LIMIT_MAX = "1000";
process.env.BCRYPT_ROUNDS = "4";
