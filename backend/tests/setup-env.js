// Test settings, set before any module reads its config.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres:///kaho_studio_test";
process.env.SECRETS_KEY = "a".repeat(64);
process.env.INTERNAL_API_TOKEN = "t".repeat(48);
process.env.ALLOWED_ORIGINS = "http://localhost:5173";
process.env.PORT = "8020";
process.env.LOG_LEVEL = "silent";
process.env.WEBHOOK_SECRET = "hook-secret";
process.env.MAX_CALL_DURATION_SECS = "600";
for (const key of ["PLIVO_FROM_NUMBER", "PLIVO_AUTH_ID", "PLIVO_AUTH_TOKEN", "REDIS_URL",
  "TRANSFER_NUMBER", "TOOL_WEBHOOK_URL"]) delete process.env[key];
// Fake Plivo and a fake voice server, started by tests/fakes.js.
process.env.PLIVO_API_BASE = "http://127.0.0.1:18765";
// A stand-in for Calendly (tests/fakeCalendly.js); no test ever books a real meeting.
process.env.CALENDLY_API_BASE = "http://127.0.0.1:18768";
process.env.PUBLIC_HOST = "127.0.0.1:18766";
process.env.PUBLIC_SCHEME = "http";
process.env.PLIVO_DIAL_TIMEOUT_MS = "3000";
process.env.STREAM_WAIT_SECS = "2";
process.env.MAX_STREAMS_PER_USER = "2";
// A fake Supabase Storage on a fixed local port (tests/storageData.test.js); never the real one.
process.env.SUPABASE_URL = "http://127.0.0.1:18767";
process.env.SUPABASE_SECRET_KEY = "sb_secret_test_key_never_real";
process.env.SUPABASE_RECORDINGS_BUCKET = "call-recordings";
// Publishing normally needs a passing test of the draft; most tests are about something
// else and publish freely. tests/agentTest.test.js turns it on where it is the point.
process.env.REQUIRE_AGENT_TEST = "false";
// Billing is switched off for the suite as a whole (hundreds of tests sign up and use the Studio at once);
// tests/billing*.test.js and tests/admin*.test.js turn it on for themselves.
process.env.BILLING_ENFORCED = "false";
process.env.ADMIN_SIGNUP_CODE = "test-admin-setup-code-0123456789";
process.env.ADMIN_ORIGINS = "http://localhost:5174";
// Google sign-in: test values only. Google's token endpoint is stubbed in tests/googleSignIn.test.js.
process.env.GOOGLE_CLIENT_ID = "1234567890-testclient.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "test-google-client-secret";
process.env.MASKING = "on"; // the masking tests; off is localDev.test.js's
process.env.VERIFY_NUMBER_OWNERSHIP = "false";
