import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/en',
  useRouter: () => ({
    push: vi.fn<(href: string) => void>(),
    replace: vi.fn<(href: string) => void>(),
    prefetch: vi.fn<(href: string) => void>(),
    back: vi.fn<() => void>(),
    refresh: vi.fn<() => void>(),
  }),
}));
