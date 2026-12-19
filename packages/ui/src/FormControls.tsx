'use client';

import type React from 'react';
import { composeRenderProps } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import {
  CheckboxButton,
  CheckboxField,
  type CheckboxFieldProps,
} from 'react-aria-components/Checkbox';
import { Form, type FormProps } from 'react-aria-components/Form';
import { ListBox, ListBoxItem } from 'react-aria-components/ListBox';
import { NumberField, type NumberFieldProps } from 'react-aria-components/NumberField';
import { Popover } from 'react-aria-components/Popover';
import { Radio, RadioGroup, type RadioGroupProps } from 'react-aria-components/RadioGroup';
import { Select, SelectValue, type SelectProps } from 'react-aria-components/Select';
import {
  FieldError,
  Input,
  Label,
  TextArea,
  TextField,
  type TextFieldProps,
} from 'react-aria-components/TextField';
import { cn } from './cn.ts';

export type AccessibleFormProps = FormProps;

/**
 * Accessible React Aria `Form` wrapper with consistent vertical spacing.
 */
export function AccessibleForm({ className, ...props }: AccessibleFormProps): React.JSX.Element {
  return <Form className={cn('flex flex-col gap-5', className)} {...props} />;
}

const fieldWrapperClassName = 'flex flex-col gap-1.5';
const labelClassName = 'text-xs font-semibold tracking-wide text-ink uppercase';
const inputBaseClassName =
  'w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink shadow-xs transition-all outline-none placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus-visible:ring-2 focus-visible:ring-brand/20 data-[invalid]:border-danger';
const errorClassName = 'text-xs font-medium text-danger';

function RequiredMark(): React.JSX.Element {
  return (
    <span aria-hidden="true" className="ml-1 text-danger">
      *
    </span>
  );
}

export type FormTextFieldProps = Omit<TextFieldProps, 'children'> & {
  label: string;
  multiline?: boolean;
  placeholder?: string;
};

/**
 * Accessible React Aria `TextField` supporting single-line inputs and multi-line textareas.
 */
export function FormTextField({
  className,
  isRequired,
  label,
  multiline = false,
  placeholder,
  ...props
}: FormTextFieldProps): React.JSX.Element {
  return (
    <TextField
      isRequired={isRequired}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(fieldWrapperClassName, resolvedClassName),
      )}
      {...props}
    >
      <Label className={labelClassName}>
        {label}
        {isRequired ? <RequiredMark /> : null}
      </Label>
      {multiline ? (
        <TextArea rows={4} placeholder={placeholder} className={inputBaseClassName} />
      ) : (
        <Input placeholder={placeholder} className={inputBaseClassName} />
      )}
      <FieldError className={errorClassName} />
    </TextField>
  );
}

export type FormNumberFieldProps = Omit<NumberFieldProps, 'children'> & {
  label: string;
  placeholder?: string;
};

/**
 * Accessible React Aria `NumberField` for numeric shipping quantities or weights.
 */
export function FormNumberField({
  className,
  isRequired,
  label,
  placeholder,
  ...props
}: FormNumberFieldProps): React.JSX.Element {
  return (
    <NumberField
      isRequired={isRequired}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn(fieldWrapperClassName, resolvedClassName),
      )}
      {...props}
    >
      <Label className={labelClassName}>
        {label}
        {isRequired ? <RequiredMark /> : null}
      </Label>
      <Input placeholder={placeholder} className={cn(inputBaseClassName, 'tabular-nums')} />
      <FieldError className={errorClassName} />
    </NumberField>
  );
}

export type FormSelectOption = {
  id?: string | null;
  label: string;
  value: string;
};

export type FormSelectFieldProps = Omit<SelectProps<FormSelectOption, 'single'>, 'children'> & {
  label: string;
  options: FormSelectOption[];
};

/**
 * Accessible React Aria `Select` styled with semantic `@theme` tokens.
 */
export function FormSelectField({
  className,
  isRequired,
  label,
  options,
  placeholder,
  ...props
}: FormSelectFieldProps): React.JSX.Element {
  return (
    <Select
      isRequired={isRequired}
      placeholder={placeholder}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn('relative flex flex-col gap-1.5', resolvedClassName),
      )}
      {...props}
    >
      <Label className={labelClassName}>
        {label}
        {isRequired ? <RequiredMark /> : null}
      </Label>
      <Button className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-left text-sm font-medium text-ink shadow-xs transition-all outline-none hover:border-brand focus-visible:ring-2 focus-visible:ring-brand/20 data-[invalid]:border-danger">
        <SelectValue className="truncate data-[placeholder]:text-ink-subtle" />
        <span aria-hidden="true" className="ml-2 text-xs text-ink-subtle">
          ▾
        </span>
      </Button>
      <Popover className="z-50 min-w-52 rounded-xl border border-border bg-surface p-1.5 card-elevated-hover">
        <ListBox items={options} className="outline-none">
          {(item) => (
            <ListBoxItem
              id={item.value}
              textValue={item.label}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm text-ink transition-colors outline-none data-[focused]:bg-brand-tint data-[focused]:text-brand data-[selected]:bg-brand-tint data-[selected]:font-semibold data-[selected]:text-brand"
            >
              {item.label}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
      <FieldError className={errorClassName} />
    </Select>
  );
}

export type FormRadioGroupFieldProps = Omit<RadioGroupProps, 'children'> & {
  label: string;
  options: FormSelectOption[];
};

/**
 * Accessible React Aria `RadioGroup` styled with semantic `@theme` tokens.
 */
export function FormRadioGroupField({
  className,
  isRequired,
  label,
  options,
  ...props
}: FormRadioGroupFieldProps): React.JSX.Element {
  return (
    <RadioGroup
      isRequired={isRequired}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn('flex flex-col gap-2.5', resolvedClassName),
      )}
      {...props}
    >
      <Label className={labelClassName}>
        {label}
        {isRequired ? <RequiredMark /> : null}
      </Label>
      <div className="flex flex-wrap gap-4">
        {options.map((option) => (
          <Radio
            key={option.id ?? option.value}
            value={option.value}
            className="group flex cursor-pointer items-center gap-2 text-sm text-ink outline-none"
          >
            {({ isSelected }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded-full border border-border-strong bg-surface transition-colors group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-brand group-data-[focus-visible]:ring-offset-1',
                    isSelected && 'border-brand bg-brand',
                  )}
                >
                  {isSelected ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-foreground" />
                  ) : null}
                </span>
                <span>{option.label}</span>
              </>
            )}
          </Radio>
        ))}
      </div>
      <FieldError className={errorClassName} />
    </RadioGroup>
  );
}

export type FormCheckboxFieldProps = Omit<CheckboxFieldProps, 'children'> & {
  label: string;
};

/**
 * Accessible React Aria `CheckboxField` with inline label and validation error display.
 */
export function FormCheckboxField({
  className,
  isRequired,
  label,
  ...props
}: FormCheckboxFieldProps): React.JSX.Element {
  return (
    <CheckboxField
      isRequired={isRequired}
      className={composeRenderProps(className, (resolvedClassName) =>
        cn('flex flex-col gap-1', resolvedClassName),
      )}
      {...props}
    >
      <CheckboxButton className="group flex cursor-pointer items-center gap-2.5 text-sm text-ink outline-none">
        {({ isSelected, isInvalid }) => (
          <>
            <span
              aria-hidden="true"
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border-strong bg-surface text-xs font-bold transition-colors group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-brand group-data-[focus-visible]:ring-offset-1',
                isInvalid && 'border-danger',
                isSelected && 'border-brand bg-brand text-brand-foreground',
              )}
            >
              {isSelected ? '✓' : null}
            </span>
            <span>
              {label}
              {isRequired ? <RequiredMark /> : null}
            </span>
          </>
        )}
      </CheckboxButton>
      <FieldError className={errorClassName} />
    </CheckboxField>
  );
}
