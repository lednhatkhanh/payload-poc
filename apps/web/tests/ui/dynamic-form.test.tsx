import type { Form } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DynamicForm } from '../../src/components/DynamicForm.tsx';

afterEach(() => {
  cleanup();
});

function makeRichText(text: string): NonNullable<Form['confirmationMessage']> {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: 'ltr',
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          children: [
            {
              type: 'text',
              version: 1,
              text,
            },
          ],
        },
      ],
    },
  };
}

function makeSampleForm(overrides: Partial<Form> = {}): Form {
  return {
    id: 42,
    tenant: 4,
    title: 'Yêu cầu chỉnh sửa Vận đơn (B/L)',
    slug: 'bl-amendment',
    published: true,
    submitButtonLabel: 'Gửi yêu cầu',
    confirmationType: 'message',
    confirmationMessage: makeRichText('Cảm ơn quý khách. Yêu cầu chỉnh sửa B/L đã được gửi.'),
    fields: [
      {
        id: 'msg1',
        blockType: 'message',
        message: makeRichText('Vui lòng nhập đầy đủ số vận đơn và email liên hệ.'),
      },
      {
        id: 'f1',
        blockType: 'text',
        name: 'blNumber',
        label: 'Số Vận Đơn',
        required: true,
      },
      {
        id: 'f2',
        blockType: 'email',
        name: 'contactEmail',
        label: 'Email liên hệ',
        required: true,
      },
      {
        id: 'f3',
        blockType: 'textarea',
        name: 'details',
        label: 'Chi tiết thay đổi',
        required: false,
      },
      {
        id: 'f4',
        blockType: 'radio',
        name: 'urgency',
        label: 'Mức độ ưu tiên',
        required: false,
        defaultValue: 'standard',
        options: [
          { id: 'r1', label: 'Tiêu chuẩn', value: 'standard' },
          { id: 'r2', label: 'Khẩn cấp', value: 'urgent' },
        ],
      },
      {
        id: 'f5',
        blockType: 'checkbox',
        name: 'termsAccepted',
        label: 'Xác nhận thông tin chính xác',
        required: true,
      },
    ],
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

type SubmitHandler = (
  formId: number,
  submissionData: { field: string; value: string }[],
) => Promise<void>;

describe('DynamicForm accessible React Aria UI boundary', () => {
  it('renders localized labels, options, message blocks, and validates required fields before submission', async () => {
    const onSubmit = vi.fn<SubmitHandler>(async () => undefined);
    const form = makeSampleForm();

    render(
      <LocaleProvider locale="vi">
        <DynamicForm form={form} locale="vi" onSubmit={onSubmit} />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 3, name: 'Yêu cầu chỉnh sửa Vận đơn (B/L)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Vui lòng nhập đầy đủ số vận đơn và email liên hệ.'),
    ).toBeInTheDocument();

    const blInput = screen.getByRole('textbox', { name: /Số Vận Đơn/i });
    const emailInput = screen.getByRole('textbox', { name: /Email liên hệ/i });
    expect(blInput).toBeRequired();
    expect(emailInput).toBeRequired();

    expect(screen.getByRole('radiogroup', { name: /Mức độ ưu tiên/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Khẩn cấp' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Xác nhận thông tin chính xác/i })).toBeRequired();

    // Submit empty form -> validation prevents submission and shows localized error feedback
    const submitButton = screen.getByRole('button', { name: 'Gửi yêu cầu' });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('submits valid field entries and displays the localized confirmation message', async () => {
    const onSubmit = vi.fn<SubmitHandler>(async () => undefined);
    const form = makeSampleForm();

    render(
      <LocaleProvider locale="vi">
        <DynamicForm form={form} locale="vi" onSubmit={onSubmit} />
      </LocaleProvider>,
    );

    fireEvent.change(screen.getByRole('textbox', { name: /Số Vận Đơn/i }), {
      target: { value: 'ONEYSGN998877' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Email liên hệ/i }), {
      target: { value: 'shipper@saigon.example' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Chi tiết thay đổi/i }), {
      target: { value: 'Update consignee address' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Khẩn cấp' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Xác nhận thông tin chính xác/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith(42, [
      { field: 'blNumber', value: 'ONEYSGN998877' },
      { field: 'contactEmail', value: 'shipper@saigon.example' },
      { field: 'details', value: 'Update consignee address' },
      { field: 'urgency', value: 'urgent' },
      { field: 'termsAccepted', value: 'true' },
    ]);

    expect(
      await screen.findByText('Cảm ơn quý khách. Yêu cầu chỉnh sửa B/L đã được gửi.'),
    ).toBeInTheDocument();
  });

  it('renders an error state when submission fails and preserves entered values', async () => {
    const onSubmit = vi.fn<SubmitHandler>(async () => {
      throw new Error('Network error');
    });
    const form = makeSampleForm({
      title: 'Global Customer Inquiry',
      submitButtonLabel: 'Send Inquiry',
      fields: [
        {
          id: 'f1',
          blockType: 'text',
          name: 'company',
          label: 'Company Name',
          required: true,
        },
      ],
    });

    render(
      <LocaleProvider locale="en">
        <DynamicForm form={form} locale="en" onSubmit={onSubmit} />
      </LocaleProvider>,
    );

    const companyInput = screen.getByRole('textbox', { name: /Company Name/i });
    fireEvent.change(companyInput, { target: { value: 'ONE Maritime Partner' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Inquiry' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Unable to submit/i);
    expect(screen.getByRole('textbox', { name: /Company Name/i })).toHaveValue(
      'ONE Maritime Partner',
    );
  });

  it('supports React Aria select and number fields and resets back to an empty form after confirmation', async () => {
    const onSubmit = vi.fn<SubmitHandler>(async () => undefined);
    const form = makeSampleForm({
      title: 'Container Booking Inquiry',
      submitButtonLabel: 'Submit Booking',
      confirmationMessage: makeRichText('Booking request received.'),
      fields: [
        {
          id: 's1',
          blockType: 'select',
          name: 'containerSize',
          label: 'Container Size',
          required: true,
          options: [
            { id: 'o1', label: '20ft Dry', value: '20gp' },
            { id: 'o2', label: '40ft High Cube', value: '40hc' },
          ],
        },
        {
          id: 'n1',
          blockType: 'number',
          name: 'quantity',
          label: 'Quantity',
          required: true,
          defaultValue: 2,
        },
      ],
    });

    render(
      <LocaleProvider locale="en">
        <DynamicForm form={form} locale="en" onSubmit={onSubmit} />
      </LocaleProvider>,
    );

    const selectButton = screen.getByRole('button', { name: /Container Size/i });
    fireEvent.click(selectButton);
    fireEvent.click(screen.getByRole('option', { name: '40ft High Cube' }));

    const qtyInput = screen.getByRole('textbox', { name: /Quantity/i });
    expect(qtyInput).toHaveValue('2');

    fireEvent.click(screen.getByRole('button', { name: 'Submit Booking' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(42, [
        { field: 'containerSize', value: '40hc' },
        { field: 'quantity', value: '2' },
      ]);
    });

    expect(await screen.findByText('Booking request received.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Submit another response' }));
    expect(screen.getByRole('button', { name: 'Submit Booking' })).toBeInTheDocument();
  });
});
