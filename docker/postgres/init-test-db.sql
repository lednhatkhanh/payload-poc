-- Create default test database for Vitest integration runs if it does not exist.
-- Parallel ticket worktrees can also override TEST_DB_NAME; Vitest setup ensures the target DB exists.
SELECT 'CREATE DATABASE payload_test_t2'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'payload_test_t2')\gexec
