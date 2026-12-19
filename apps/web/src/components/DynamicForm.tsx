'use client';

import type { Form } from '@repo/payload-types';
import {
  AccessibleForm,
  AppLink,
  BrandButton,
  cn,
  FormCheckboxField,
  FormNumberField,
  FormRadioGroupField,
  FormSelectField,
  FormTextField,
  IconAlertTriangle,
  IconCheckCircle,
} from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import { type FormSubmissionEntry, submitForm } from '../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale, type SupportedLocale } from '../lib/locales.ts';

type FormFieldBlock = NonNullable<Form['fields']>[number];

export type DynamicFormProps = {
  form: Form;
  locale: string;
  onSubmit?: (formId: number, submissionData: FormSubmissionEntry[]) => Promise<unknown>;
};

type FormMessages = {
  defaultConfirmation: string;
  defaultSubmitLabel: string;
  invalidEmail: string;
  requiredField: string;
  resetButton: string;
  selectPlaceholder: string;
  submissionFailed: string;
  submitting: string;
  validationSummary: string;
};

const FORM_MESSAGES: Record<SupportedLocale, FormMessages> = {
  en: {
    defaultConfirmation: 'Thank you. Your submission has been received.',
    defaultSubmitLabel: 'Submit',
    invalidEmail: 'Please enter a valid email address.',
    requiredField: 'This field is required.',
    resetButton: 'Submit another response',
    selectPlaceholder: 'Select an option',
    submissionFailed: 'Unable to submit the form right now. Please try again.',
    submitting: 'Submitting...',
    validationSummary: 'Please complete all required fields before submitting.',
  },
  vi: {
    defaultConfirmation: 'Cảm ơn quý khách. Thông tin đã được ghi nhận.',
    defaultSubmitLabel: 'Gửi',
    invalidEmail: 'Vui lòng nhập địa chỉ email hợp lệ.',
    requiredField: 'Vui lòng nhập thông tin này.',
    resetButton: 'Gửi yêu cầu khác',
    selectPlaceholder: 'Chọn một mục',
    submissionFailed: 'Unable to submit / Không thể gửi biểu mẫu lúc này. Vui lòng thử lại.',
    submitting: 'Đang gửi...',
    validationSummary: 'Vui lòng điền đầy đủ các trường bắt buộc trước khi gửi.',
  },
  ja: {
    defaultConfirmation: 'お問い合わせありがとうございます。送信が完了しました。',
    defaultSubmitLabel: '送信',
    invalidEmail: '有効なメールアドレスを入力してください。',
    requiredField: 'この項目は必須です。',
    resetButton: '別の回答を送信する',
    selectPlaceholder: '選択してください',
    submissionFailed: 'Unable to submit / 送信に失敗しました。時間をおいて再度お試しください。',
    submitting: '送信中...',
    validationSummary: '必須項目をご入力のうえ、再度送信してください。',
  },
};

type LexicalNodeLike = {
  children?: LexicalNodeLike[];
  text?: unknown;
  type?: unknown;
};

function collectNodeText(node: LexicalNodeLike): string {
  if (typeof node.text === 'string') {
    return node.text;
  }
  if (!Array.isArray(node.children)) {
    return '';
  }
  return node.children.map((child) => collectNodeText(child)).join('');
}

/**
 * Extracts plain-text paragraphs from a Payload Lexical JSON value for safe, dependency-free rendering.
 */
function extractRichTextParagraphs(richText: unknown): string[] {
  if (typeof richText === 'string') {
    return richText.trim() ? [richText.trim()] : [];
  }
  if (!richText || typeof richText !== 'object' || !('root' in richText)) {
    return [];
  }
  const root = (richText as { root?: LexicalNodeLike }).root;
  if (!root || !Array.isArray(root.children)) {
    return [];
  }
  return root.children
    .map((child) => collectNodeText(child).trim())
    .filter((text) => text.length > 0);
}

type FieldValuesState = Record<string, string | number | boolean | undefined>;

function buildInitialValues(fields: FormFieldBlock[]): FieldValuesState {
  const initial: FieldValuesState = {};
  for (const field of fields) {
    if (field.blockType === 'message') {
      continue;
    }
    if (
      'defaultValue' in field &&
      field.defaultValue !== null &&
      field.defaultValue !== undefined
    ) {
      initial[field.name] = field.defaultValue;
    } else if (field.blockType === 'checkbox') {
      initial[field.name] = false;
    }
  }
  return initial;
}

function formatEntryValue(value: string | number | boolean | undefined): string {
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return Number.isNaN(value) ? '' : String(value);
  }
  return typeof value === 'string' ? value.trim() : '';
}

function validateFields(
  fields: FormFieldBlock[],
  values: FieldValuesState,
  messages: FormMessages,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (field.blockType === 'message') {
      continue;
    }
    const rawValue = values[field.name];
    const isRequired = Boolean(field.required);

    if (field.blockType === 'checkbox') {
      if (isRequired && rawValue !== true) {
        errors[field.name] = messages.requiredField;
      }
      continue;
    }

    if (field.blockType === 'number') {
      const hasNumber = typeof rawValue === 'number' && !Number.isNaN(rawValue);
      if (isRequired && !hasNumber) {
        errors[field.name] = messages.requiredField;
      }
      continue;
    }

    const strValue = typeof rawValue === 'string' ? rawValue.trim() : '';
    if (isRequired && strValue.length === 0) {
      errors[field.name] = messages.requiredField;
      continue;
    }

    if (
      field.blockType === 'email' &&
      strValue.length > 0 &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strValue)
    ) {
      errors[field.name] = messages.invalidEmail;
    }
  }
  return errors;
}

/**
 * Accessible React Aria dynamic form renderer for Payload `@payloadcms/plugin-form-builder` schemas.
 */
export function DynamicForm({ form, locale, onSubmit }: DynamicFormProps): React.JSX.Element {
  const activeLocale: SupportedLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const messages = FORM_MESSAGES[activeLocale];
  const fields = form.fields ?? [];

  const [values, setValues] = useState<FieldValuesState>(() => buildInitialValues(fields));
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [hasValidationBanner, setHasValidationBanner] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const setFieldValue = (name: string, nextValue: string | number | boolean | undefined): void => {
    setValues((prev) => ({ ...prev, [name]: nextValue }));
    if (validationErrors[name]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateFields(fields, values, messages);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      setHasValidationBanner(true);
      return;
    }

    setValidationErrors({});
    setHasValidationBanner(false);
    setIsSubmitting(true);

    const submissionData: FormSubmissionEntry[] = fields
      .filter((field): field is Exclude<FormFieldBlock, { blockType: 'message' }> => {
        return field.blockType !== 'message';
      })
      .map((field) => ({
        field: field.name,
        value: formatEntryValue(values[field.name]),
      }));

    try {
      if (onSubmit) {
        await onSubmit(form.id, submissionData);
      } else {
        await submitForm(form.id, submissionData);
      }
      setIsSubmitted(true);
    } catch {
      setSubmitError(messages.submissionFailed);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = (): void => {
    setValues(buildInitialValues(fields));
    setValidationErrors({});
    setHasValidationBanner(false);
    setSubmitError(null);
    setIsSubmitted(false);
  };

  const confirmationParagraphs = extractRichTextParagraphs(form.confirmationMessage);
  const submitLabel = form.submitButtonLabel?.trim() || messages.defaultSubmitLabel;

  if (isSubmitted) {
    return (
      <section
        aria-live="polite"
        className="overflow-hidden rounded-2xl border border-t-4 border-border border-t-success bg-surface p-6 card-elevated lg:p-8"
      >
        <h3 className="font-display text-xl font-bold tracking-tight text-ink">{form.title}</h3>
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-success-border bg-success-tint p-4 text-sm font-medium text-success">
          <IconCheckCircle className="mt-0.5 h-5 w-5" />
          <div>
            {confirmationParagraphs.length > 0 ? (
              confirmationParagraphs.map((paragraph, index) => (
                <p key={`${form.id}-confirm-${index}`} className={index > 0 ? 'mt-2' : undefined}>
                  {paragraph}
                </p>
              ))
            ) : (
              <p>{messages.defaultConfirmation}</p>
            )}
            {form.confirmationType === 'redirect' && form.redirect?.url ? (
              <div className="mt-3">
                <AppLink href={form.redirect.url} variant="inline">
                  {form.redirect.url}
                </AppLink>
              </div>
            ) : null}
          </div>
        </div>
        <div className="mt-5">
          <BrandButton variant="secondary" type="button" onPress={handleReset}>
            {messages.resetButton}
          </BrandButton>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-t-4 border-border border-t-brand bg-surface p-6 card-elevated lg:p-8">
      <h3 className="font-display text-xl font-bold tracking-tight text-ink">{form.title}</h3>

      {hasValidationBanner || submitError ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-tint px-4 py-3 text-sm font-medium text-danger"
        >
          <IconAlertTriangle className="mt-0.5 h-4 w-4" />
          <span>{submitError ?? messages.validationSummary}</span>
        </div>
      ) : null}

      <div className="mt-6">
        <AccessibleForm
          validationBehavior="aria"
          validationErrors={validationErrors}
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {fields.map((field, index) => {
              const key = field.id ?? `${form.id}-field-${index}`;
              const isHalfWidth =
                'width' in field && typeof field.width === 'number' && field.width <= 50;
              const colSpanClass = isHalfWidth ? 'sm:col-span-1' : 'sm:col-span-2';

              if (field.blockType === 'message') {
                const paragraphs = extractRichTextParagraphs(field.message);
                if (paragraphs.length === 0) {
                  return null;
                }
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-ink-muted sm:col-span-2"
                  >
                    {paragraphs.map((paragraph, pIndex) => (
                      <p key={`${key}-p-${pIndex}`} className={pIndex > 0 ? 'mt-2' : undefined}>
                        {paragraph}
                      </p>
                    ))}
                  </div>
                );
              }

              const fieldLabel = field.label?.trim() || field.name;
              const isRequired = Boolean(field.required);

              if (field.blockType === 'textarea') {
                return (
                  <div key={key} className={colSpanClass}>
                    <FormTextField
                      name={field.name}
                      label={fieldLabel}
                      multiline
                      isRequired={isRequired}
                      value={
                        typeof values[field.name] === 'string' ? (values[field.name] as string) : ''
                      }
                      onChange={(val) => setFieldValue(field.name, val)}
                    />
                  </div>
                );
              }

              if (field.blockType === 'number') {
                const numVal = values[field.name];
                return (
                  <div key={key} className={colSpanClass}>
                    <FormNumberField
                      name={field.name}
                      label={fieldLabel}
                      isRequired={isRequired}
                      value={typeof numVal === 'number' ? numVal : Number.NaN}
                      onChange={(val) => setFieldValue(field.name, val)}
                    />
                  </div>
                );
              }

              if (field.blockType === 'select') {
                const options = (field.options ?? []).map((opt) => ({
                  id: opt.id,
                  label: opt.label,
                  value: opt.value,
                }));
                return (
                  <div key={key} className={colSpanClass}>
                    <FormSelectField
                      name={field.name}
                      label={fieldLabel}
                      isRequired={isRequired}
                      placeholder={field.placeholder ?? messages.selectPlaceholder}
                      options={options}
                      value={
                        typeof values[field.name] === 'string'
                          ? (values[field.name] as string)
                          : null
                      }
                      onChange={(selectedKey) => {
                        if (typeof selectedKey === 'string') {
                          setFieldValue(field.name, selectedKey);
                        }
                      }}
                    />
                  </div>
                );
              }

              if (field.blockType === 'radio') {
                const options = (field.options ?? []).map((opt) => ({
                  id: opt.id,
                  label: opt.label,
                  value: opt.value,
                }));
                return (
                  <div key={key} className={colSpanClass}>
                    <FormRadioGroupField
                      name={field.name}
                      label={fieldLabel}
                      isRequired={isRequired}
                      options={options}
                      value={
                        typeof values[field.name] === 'string' ? (values[field.name] as string) : ''
                      }
                      onChange={(val) => setFieldValue(field.name, val)}
                    />
                  </div>
                );
              }

              if (field.blockType === 'checkbox') {
                return (
                  <div key={key} className={colSpanClass}>
                    <FormCheckboxField
                      name={field.name}
                      label={fieldLabel}
                      isRequired={isRequired}
                      isSelected={values[field.name] === true}
                      onChange={(isSelected) => setFieldValue(field.name, isSelected)}
                    />
                  </div>
                );
              }

              return (
                <div key={key} className={cn(colSpanClass)}>
                  <FormTextField
                    name={field.name}
                    label={fieldLabel}
                    type={field.blockType === 'email' ? 'email' : 'text'}
                    isRequired={isRequired}
                    value={
                      typeof values[field.name] === 'string' ? (values[field.name] as string) : ''
                    }
                    onChange={(val) => setFieldValue(field.name, val)}
                  />
                </div>
              );
            })}
          </div>

          <div className="pt-2">
            <BrandButton size="lg" type="submit" variant="primary" isDisabled={isSubmitting}>
              {isSubmitting ? messages.submitting : submitLabel}
            </BrandButton>
          </div>
        </AccessibleForm>
      </div>
    </section>
  );
}
