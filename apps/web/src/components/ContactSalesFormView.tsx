'use client';

import type { Form, Tenant } from '@repo/payload-types';
import {
  AccessibleForm,
  AppLink,
  BrandButton,
  cn,
  FormCheckboxField,
  FormSelectField,
  type FormSelectOption,
  FormTextField,
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconCheckCircle,
  IconInfo,
} from '@repo/ui';
import type React from 'react';
import { useState } from 'react';
import { type FormSubmissionEntry, submitForm } from '../lib/cms.ts';
import {
  getOfficeLocationsForCountry,
  PHONE_DIALING_CODES,
  SALES_DEPARTMENTS,
  SALES_ENQUIRY_TYPES,
  SALES_JOB_TITLES,
} from '../lib/localPortal.ts';

export type ContactSalesFormViewProps = {
  form?: Form | null;
  locale: string;
  onSubmit?: (formId: number, submissionData: FormSubmissionEntry[]) => Promise<unknown>;
  tenants?: Tenant[];
};

type SalesFormState = {
  companyEmail: string;
  companyName: string;
  countryDistrict: string;
  department: string;
  enquiryDetails: string;
  firstName: string;
  jobTitle: string;
  lastName: string;
  marketingConsent: boolean;
  officeLocation: string;
  phoneCountryCode: string;
  phoneNumber: string;
  privacyAccepted: boolean;
  salesEnquiryType: string;
};

const INITIAL_STATE: SalesFormState = {
  companyEmail: '',
  companyName: '',
  countryDistrict: '',
  department: '',
  enquiryDetails: '',
  firstName: '',
  jobTitle: '',
  lastName: '',
  marketingConsent: false,
  officeLocation: '',
  phoneCountryCode: '+1',
  phoneNumber: '',
  privacyAccepted: false,
  salesEnquiryType: '',
};

const DEFAULT_COUNTRIES: FormSelectOption[] = [
  { value: 'us', label: 'United States' },
  { value: 'vn', label: 'Vietnam' },
  { value: 'jp', label: 'Japan' },
  { value: 'sg', label: 'Singapore' },
  { value: 'de', label: 'Germany' },
  { value: 'br', label: 'Brazil' },
  { value: 'ae', label: 'United Arab Emirates' },
  { value: 'za', label: 'South Africa' },
  { value: 'au', label: 'Australia' },
];

/**
 * 2-step Sales Team inquiry wizard inspired by `one-line.com/en/contact-us/contact-our-sales-team`,
 * backed by Payload Form Builder (`contact-our-sales-team`) and React Aria accessible controls.
 */
export function ContactSalesFormView({
  form,
  locale,
  onSubmit,
  tenants = [],
}: ContactSalesFormViewProps): React.JSX.Element {
  const basePath = `/${locale}`;
  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<SalesFormState>(INITIAL_STATE);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const countryOptions: FormSelectOption[] =
    tenants.length > 0
      ? tenants
          .filter((tenant) => !tenant.isGlobal && tenant.slug !== 'global')
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((tenant) => ({
            value: tenant.slug,
            label: tenant.name,
          }))
      : DEFAULT_COUNTRIES;

  const officeOptions = getOfficeLocationsForCountry(values.countryDistrict);

  const clearError = (field: keyof SalesFormState): void => {
    setValidationErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const updateField = <K extends keyof SalesFormState>(
    field: K,
    value: SalesFormState[K],
  ): void => {
    setValues((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'countryDistrict' ? { officeLocation: '' } : {}),
    }));
    clearError(field);
    if (field === 'countryDistrict') {
      clearError('officeLocation');
    }
  };

  const validateStepOne = (): boolean => {
    const errors: Record<string, string> = {};
    if (!values.salesEnquiryType) {
      errors.salesEnquiryType = 'Please select a sales enquiry type.';
    }
    if (!values.countryDistrict) {
      errors.countryDistrict = 'Please select your country or district.';
    }
    if (!values.officeLocation) {
      errors.officeLocation = 'Please select your office location.';
    }
    if (!values.enquiryDetails.trim()) {
      errors.enquiryDetails = 'Please describe your sales enquiry.';
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBannerError('Please complete all required fields in Step 1 before continuing.');
      return false;
    }
    setBannerError(null);
    return true;
  };

  const validateStepTwo = (): boolean => {
    const errors: Record<string, string> = {};
    if (!values.firstName.trim()) {
      errors.firstName = 'First name is required.';
    }
    if (!values.lastName.trim()) {
      errors.lastName = 'Last name is required.';
    }
    if (!values.jobTitle) {
      errors.jobTitle = 'Please select your job title.';
    }
    if (!values.department) {
      errors.department = 'Please select your department.';
    }
    if (!values.companyName.trim()) {
      errors.companyName = 'Company name is required.';
    }
    const trimmedEmail = values.companyEmail.trim();
    if (!trimmedEmail) {
      errors.companyEmail = 'Company email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.companyEmail = 'Please enter a valid email address.';
    }
    if (!values.phoneCountryCode) {
      errors.phoneCountryCode = 'Select a dialing code.';
    }
    if (!values.phoneNumber.trim()) {
      errors.phoneNumber = 'Phone number is required.';
    }
    if (!values.privacyAccepted) {
      errors.privacyAccepted =
        'Please confirm you have read and understood the Privacy Policy, Terms of Service & Indemnity Agreement.';
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBannerError('Please complete all required contact fields before submitting.');
      return false;
    }
    setBannerError(null);
    return true;
  };

  const handleContinue = (): void => {
    if (validateStepOne()) {
      setStep(2);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (step === 1) {
      handleContinue();
      return;
    }

    if (!validateStepTwo()) {
      return;
    }

    const submissionData: FormSubmissionEntry[] = [
      { field: 'salesEnquiryType', value: values.salesEnquiryType },
      { field: 'countryDistrict', value: values.countryDistrict },
      { field: 'officeLocation', value: values.officeLocation },
      { field: 'enquiryDetails', value: values.enquiryDetails.trim() },
      { field: 'firstName', value: values.firstName.trim() },
      { field: 'lastName', value: values.lastName.trim() },
      { field: 'jobTitle', value: values.jobTitle },
      { field: 'department', value: values.department },
      { field: 'companyName', value: values.companyName.trim() },
      { field: 'companyEmail', value: values.companyEmail.trim() },
      { field: 'phoneCountryCode', value: values.phoneCountryCode },
      { field: 'phoneNumber', value: values.phoneNumber.trim() },
      { field: 'privacyAccepted', value: values.privacyAccepted ? 'true' : 'false' },
      { field: 'marketingConsent', value: values.marketingConsent ? 'true' : 'false' },
    ];

    setIsSubmitting(true);
    setBannerError(null);

    try {
      const formId = form?.id ?? 0;
      if (onSubmit) {
        await onSubmit(formId, submissionData);
      } else if (form?.id) {
        await submitForm(form.id, submissionData);
      } else {
        throw new Error('Sales inquiry form is not configured in CMS.');
      }
      setIsSubmitted(true);
    } catch {
      setBannerError(
        'Unable to submit your sales enquiry right now. Please try again shortly or reach out via Contact Us.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = (): void => {
    setValues(INITIAL_STATE);
    setValidationErrors({});
    setBannerError(null);
    setStep(1);
    setIsSubmitted(false);
  };

  const selectedCountryLabel =
    countryOptions.find((option) => option.value === values.countryDistrict)?.label ??
    values.countryDistrict;
  const selectedOfficeLabel =
    officeOptions.find((option) => option.value === values.officeLocation)?.label ??
    values.officeLocation;

  return (
    <main className="flex flex-1 flex-col">
      {/* Compact Header */}
      <section className="border-b border-border-dark bg-navy text-on-dark">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-12">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-on-dark-muted"
          >
            <AppLink href={basePath} variant="inline-dark">
              Home
            </AppLink>
            <span aria-hidden="true">/</span>
            <AppLink href={`${basePath}/contact-us`} variant="inline-dark">
              Contact Us
            </AppLink>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-on-dark">
              Contact Our Sales Team
            </span>
          </nav>

          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-on-dark sm:text-4xl">
              Contact Our Sales Team
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-on-dark-muted sm:text-base">
              Share your shipping requirements and our regional commercial desk will follow up with
              tailored pricing and routing options.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
        {/* Info Redirect Banner */}
        <aside className="flex items-start gap-3 rounded-xl border border-l-4 border-border border-l-brand bg-surface px-5 py-4 text-sm text-ink-muted card-elevated">
          <IconInfo className="mt-0.5 h-5 w-5 shrink-0" tone="brand" />
          <p>
            Looking for assistance with an existing booking, Bill of Lading, or shipment status?
            Please visit our{' '}
            <AppLink href={`${basePath}/contact-us`} variant="inline">
              Customer Service &amp; Local Offices hub
            </AppLink>{' '}
            for faster support.
          </p>
        </aside>

        {isSubmitted ? (
          <section
            aria-live="polite"
            className="flex flex-col gap-5 rounded-2xl border border-t-4 border-border border-t-success bg-surface p-8 card-elevated"
          >
            <div className="flex items-start gap-3 rounded-xl border border-success-border bg-success-tint p-5 text-sm font-medium text-success">
              <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="font-display text-lg font-bold text-ink">Sales enquiry received</h2>
                <p className="mt-1">
                  Thank you, {values.firstName}. Our sales team in{' '}
                  <strong>{selectedOfficeLabel}</strong> ({selectedCountryLabel}) has received your
                  enquiry and will respond to <strong>{values.companyEmail}</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <BrandButton variant="secondary" onPress={handleReset}>
                Submit another enquiry
              </BrandButton>
              <AppLink href={`${basePath}/contact-us`} variant="pill">
                Back to Contact Us
              </AppLink>
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-border bg-surface card-elevated">
            {/* 2-Step Horizontal Progress Stepper */}
            <ol
              aria-label="Enquiry form progress"
              className="grid grid-cols-2 divide-x divide-border border-b border-border bg-surface-muted"
            >
              <li
                aria-current={step === 1 ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-3 px-6 py-4 text-sm font-semibold',
                  step === 1 ? 'bg-surface text-brand' : 'text-success',
                )}
              >
                {step === 2 ? (
                  <IconCheckCircle className="h-5 w-5 shrink-0" tone="success" />
                ) : (
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
                    1
                  </span>
                )}
                <span>How can we help?</span>
              </li>
              <li
                aria-current={step === 2 ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-3 px-6 py-4 text-sm font-semibold',
                  step === 2 ? 'bg-surface text-brand' : 'text-ink-subtle',
                )}
              >
                <span
                  className={cn(
                    'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    step === 2
                      ? 'bg-brand text-brand-foreground'
                      : 'border border-border-strong bg-surface text-ink-subtle',
                  )}
                >
                  2
                </span>
                <span>Contact Information</span>
              </li>
            </ol>

            <div className="p-6 lg:p-8">
              {bannerError ? (
                <div
                  role="alert"
                  className="mb-6 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-tint px-4 py-3 text-sm font-medium text-danger"
                >
                  <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{bannerError}</span>
                </div>
              ) : null}

              <AccessibleForm
                validationBehavior="aria"
                validationErrors={validationErrors}
                onSubmit={(event) => {
                  void handleSubmit(event);
                }}
              >
                {step === 1 ? (
                  <>
                    <FormSelectField
                      isRequired
                      label="Sales Enquiry Type"
                      name="salesEnquiryType"
                      options={SALES_ENQUIRY_TYPES}
                      placeholder="Select enquiry type"
                      value={values.salesEnquiryType || null}
                      onChange={(key) => {
                        if (typeof key === 'string') {
                          updateField('salesEnquiryType', key);
                        }
                      }}
                    />

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <FormSelectField
                          isRequired
                          label="Your Country/District"
                          name="countryDistrict"
                          options={countryOptions}
                          placeholder="Select your country/district"
                          value={values.countryDistrict || null}
                          onChange={(key) => {
                            if (typeof key === 'string') {
                              updateField('countryDistrict', key);
                            }
                          }}
                        />
                        <p className="text-xs text-ink-subtle">
                          Select your office location, not the shipment destination.
                        </p>
                      </div>

                      <FormSelectField
                        isRequired
                        label="Your Office Location"
                        name="officeLocation"
                        options={officeOptions}
                        placeholder="Select an office location"
                        value={values.officeLocation || null}
                        onChange={(key) => {
                          if (typeof key === 'string') {
                            updateField('officeLocation', key);
                          }
                        }}
                      />
                    </div>

                    <FormTextField
                      isRequired
                      label="Sales Enquiry Details"
                      multiline
                      name="enquiryDetails"
                      placeholder="Describe origin/destination ports, cargo type, volume, and target sailing dates..."
                      value={values.enquiryDetails}
                      onChange={(val) => updateField('enquiryDetails', val)}
                    />

                    <div className="flex items-center justify-end border-t border-border pt-5">
                      <BrandButton
                        size="lg"
                        type="button"
                        variant="primary"
                        onPress={handleContinue}
                      >
                        Continue
                        <IconArrowRight className="h-4 w-4" />
                      </BrandButton>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormTextField
                        isRequired
                        label="First Name"
                        name="firstName"
                        value={values.firstName}
                        onChange={(val) => updateField('firstName', val)}
                      />
                      <FormTextField
                        isRequired
                        label="Last Name"
                        name="lastName"
                        value={values.lastName}
                        onChange={(val) => updateField('lastName', val)}
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormSelectField
                        isRequired
                        label="Job Title"
                        name="jobTitle"
                        options={SALES_JOB_TITLES}
                        placeholder="Select job title"
                        value={values.jobTitle || null}
                        onChange={(key) => {
                          if (typeof key === 'string') {
                            updateField('jobTitle', key);
                          }
                        }}
                      />
                      <FormSelectField
                        isRequired
                        label="Department"
                        name="department"
                        options={SALES_DEPARTMENTS}
                        placeholder="Select department"
                        value={values.department || null}
                        onChange={(key) => {
                          if (typeof key === 'string') {
                            updateField('department', key);
                          }
                        }}
                      />
                    </div>

                    <FormTextField
                      isRequired
                      label="Company Name"
                      name="companyName"
                      value={values.companyName}
                      onChange={(val) => updateField('companyName', val)}
                    />

                    <FormTextField
                      isRequired
                      label="Company Email"
                      name="companyEmail"
                      placeholder="name@company.com"
                      type="email"
                      value={values.companyEmail}
                      onChange={(val) => updateField('companyEmail', val)}
                    />

                    <div className="flex flex-col gap-1.5">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-1">
                          <FormSelectField
                            isRequired
                            label="Dialing Code"
                            name="phoneCountryCode"
                            options={PHONE_DIALING_CODES}
                            placeholder="+1"
                            value={values.phoneCountryCode || null}
                            onChange={(key) => {
                              if (typeof key === 'string') {
                                updateField('phoneCountryCode', key);
                              }
                            }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <FormTextField
                            isRequired
                            label="Phone Number"
                            name="phoneNumber"
                            placeholder="555 010 2030"
                            type="tel"
                            value={values.phoneNumber}
                            onChange={(val) => updateField('phoneNumber', val)}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-ink-subtle">
                        Please provide your phone number if you would like us to call you back.
                      </p>
                    </div>

                    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface-muted p-4">
                      <FormCheckboxField
                        isRequired
                        isSelected={values.privacyAccepted}
                        label="I have read and understood ONE's Privacy Policy, Terms of Service & Indemnity Agreement."
                        name="privacyAccepted"
                        onChange={(checked) => updateField('privacyAccepted', checked)}
                      />
                      <FormCheckboxField
                        isSelected={values.marketingConsent}
                        label="I agree to receive marketing communications, updates, news and special offers from Ocean Network Express."
                        name="marketingConsent"
                        onChange={(checked) => updateField('marketingConsent', checked)}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                      <BrandButton
                        size="lg"
                        type="button"
                        variant="secondary"
                        onPress={() => {
                          setBannerError(null);
                          setStep(1);
                        }}
                      >
                        <IconArrowLeft className="h-4 w-4" />
                        Back
                      </BrandButton>
                      <BrandButton
                        isDisabled={isSubmitting}
                        size="lg"
                        type="submit"
                        variant="primary"
                      >
                        {isSubmitting ? 'Submitting...' : 'Submit'}
                      </BrandButton>
                    </div>
                  </>
                )}
              </AccessibleForm>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
