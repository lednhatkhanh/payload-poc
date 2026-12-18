import { LocaleProvider } from '@repo/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LocaleSwitcher } from '../../src/components/LocaleSwitcher.tsx';

describe('React Aria LocaleSwitcher UI boundary', () => {
  it('switches between en, vi, and ja while preserving the country tenant path', () => {
    const onNavigate = vi.fn<(href: string) => void>();

    render(
      <LocaleProvider locale="en">
        <LocaleSwitcher
          locale="en"
          currentPath="/en/local-information/jp"
          onNavigate={onNavigate}
        />
      </LocaleProvider>,
    );

    const trigger = screen.getByRole('button', { name: /Language/i });
    expect(trigger).toHaveTextContent('English');

    fireEvent.click(trigger);

    const jaOption = screen.getByRole('option', { name: '日本語' });
    expect(screen.getByRole('option', { name: 'Tiếng Việt' })).toBeInTheDocument();

    fireEvent.click(jaOption);

    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith('/ja/local-information/jp');
  });
});
