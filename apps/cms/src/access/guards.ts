import { type Access, APIError, type CollectionBeforeChangeHook, type Field } from 'payload';
import { extractRelationId } from '../lib/relations.ts';
import {
  buildTenantScopedAccess,
  canEditTenant,
  canTranslateLocale,
  canTranslateTenant,
  getEditableTenantIds,
  isGlobalAdmin,
  isGlobalEditor,
  isTranslatorOnly,
  isUserWithRoles,
} from './roles.ts';

const SYSTEM_IGNORED_KEYS: ReadonlySet<string> = new Set(['id', 'createdAt', 'updatedAt', 'sizes']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepEqual(next: unknown, prev: unknown): boolean {
  if (Object.is(next, prev)) {
    return true;
  }
  if ((next === null || next === undefined) && (prev === null || prev === undefined)) {
    return true;
  }
  if (Array.isArray(next) && Array.isArray(prev)) {
    if (next.length !== prev.length) {
      return false;
    }
    return next.every((item, index) => deepEqual(item, prev[index]));
  }
  if (isRecord(next) && isRecord(prev)) {
    const keys = new Set([...Object.keys(next), ...Object.keys(prev)]);
    for (const key of keys) {
      if (!deepEqual(next[key], prev[key])) {
        return false;
      }
    }
    return true;
  }
  return false;
}

/**
 * Compares an incoming field value against the original stored value, accounting for
 * Payload partial updates, relationship objects vs IDs, date normalization, and booleans.
 */
export function areFieldValuesEqual(field: Field, next: unknown, prev: unknown): boolean {
  if (next === undefined) {
    return true;
  }
  if ((next === null || next === undefined) && (prev === null || prev === undefined)) {
    return true;
  }

  if (field.type === 'relationship' || field.type === 'upload') {
    if ('hasMany' in field && field.hasMany) {
      if (!Array.isArray(next) || !Array.isArray(prev) || next.length !== prev.length) {
        return false;
      }
      return next.every(
        (item, index) =>
          String(extractRelationId(item) ?? '') === String(extractRelationId(prev[index]) ?? ''),
      );
    }
    return String(extractRelationId(next) ?? '') === String(extractRelationId(prev) ?? '');
  }

  if (field.type === 'date') {
    if (typeof next === 'string' && typeof prev === 'string') {
      const nextTime = Date.parse(next);
      const prevTime = Date.parse(prev);
      if (!Number.isNaN(nextTime) && !Number.isNaN(prevTime)) {
        return nextTime === prevTime;
      }
      return next === prev;
    }
    return deepEqual(next, prev);
  }

  if (field.type === 'checkbox') {
    return Boolean(next) === Boolean(prev);
  }

  return deepEqual(next, prev);
}

/**
 * Flattens layout-only wrappers (`row`, `collapsible`, unnamed `tabs`) to collect top-level
 * named fields from a Payload field array.
 */
function flattenNamedFields(fields: readonly Field[]): Field[] {
  const result: Field[] = [];
  for (const field of fields) {
    if (field.type === 'row' || field.type === 'collapsible') {
      result.push(...flattenNamedFields(field.fields));
    } else if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        if ('name' in tab && tab.name) {
          result.push({
            name: tab.name,
            type: 'group',
            fields: tab.fields,
          });
        } else {
          result.push(...flattenNamedFields(tab.fields));
        }
      }
    } else if ('name' in field && field.name) {
      result.push(field);
    }
  }
  return result;
}

/**
 * Throws 403 if any named field outside `allowedTopLevelFields` changed relative to `originalDoc`.
 */
export function assertOnlyAllowedFieldsChanged(options: {
  allowedTopLevelFields: ReadonlySet<string>;
  data: Record<string, unknown>;
  errorMessage: string;
  fields: readonly Field[];
  originalDoc: Record<string, unknown> | undefined;
}): void {
  const namedFields = flattenNamedFields(options.fields);
  const knownNames = new Set<string>();

  for (const field of namedFields) {
    if (!('name' in field) || !field.name) {
      continue;
    }
    knownNames.add(field.name);
    if (SYSTEM_IGNORED_KEYS.has(field.name) || options.allowedTopLevelFields.has(field.name)) {
      continue;
    }
    const nextValue = options.data[field.name];
    if (nextValue === undefined) {
      continue;
    }
    const prevValue = options.originalDoc?.[field.name];
    if (!areFieldValuesEqual(field, nextValue, prevValue)) {
      throw new APIError(
        `${options.errorMessage} Field "${field.name}" cannot be modified.`,
        403,
        undefined,
        true,
      );
    }
  }

  for (const key of Object.keys(options.data)) {
    if (
      knownNames.has(key) ||
      SYSTEM_IGNORED_KEYS.has(key) ||
      options.allowedTopLevelFields.has(key)
    ) {
      continue;
    }
    const nextValue = options.data[key];
    if (nextValue !== undefined && !deepEqual(nextValue, options.originalDoc?.[key])) {
      throw new APIError(
        `${options.errorMessage} Field "${key}" cannot be modified.`,
        403,
        undefined,
        true,
      );
    }
  }
}

function hasLocalizedChangeRecursive(
  fields: readonly Field[],
  currentData: Record<string, unknown>,
  currentOriginal: Record<string, unknown> | undefined,
): boolean {
  for (const field of fields) {
    if (field.type === 'row' || field.type === 'collapsible') {
      if (hasLocalizedChangeRecursive(field.fields, currentData, currentOriginal)) {
        return true;
      }
      continue;
    }

    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        if ('name' in tab && tab.name) {
          const nextTab = currentData[tab.name];
          const prevTab = currentOriginal?.[tab.name];
          if (tab.localized) {
            if (nextTab !== undefined && !deepEqual(nextTab, prevTab)) {
              return true;
            }
          } else if (
            isRecord(nextTab) &&
            hasLocalizedChangeRecursive(
              tab.fields,
              nextTab,
              isRecord(prevTab) ? prevTab : undefined,
            )
          ) {
            return true;
          }
        } else if (hasLocalizedChangeRecursive(tab.fields, currentData, currentOriginal)) {
          return true;
        }
      }
      continue;
    }

    if (!('name' in field) || !field.name) {
      continue;
    }

    const nextValue = currentData[field.name];
    if (nextValue === undefined) {
      continue;
    }
    const prevValue = currentOriginal?.[field.name];

    if ('localized' in field && field.localized) {
      if (!areFieldValuesEqual(field, nextValue, prevValue)) {
        return true;
      }
      continue;
    }

    if (field.type === 'group' && isRecord(nextValue)) {
      if (
        hasLocalizedChangeRecursive(
          field.fields,
          nextValue,
          isRecord(prevValue) ? prevValue : undefined,
        )
      ) {
        return true;
      }
      continue;
    }

    if (field.type === 'array' && Array.isArray(nextValue) && Array.isArray(prevValue)) {
      const length = Math.min(nextValue.length, prevValue.length);
      for (let i = 0; i < length; i += 1) {
        const nextRow = nextValue[i];
        const prevRow = prevValue[i];
        if (
          isRecord(nextRow) &&
          hasLocalizedChangeRecursive(
            field.fields,
            nextRow,
            isRecord(prevRow) ? prevRow : undefined,
          )
        ) {
          return true;
        }
      }
      continue;
    }

    if (field.type === 'blocks' && Array.isArray(nextValue) && Array.isArray(prevValue)) {
      const length = Math.min(nextValue.length, prevValue.length);
      for (let i = 0; i < length; i += 1) {
        const nextBlock = nextValue[i];
        const prevBlock = prevValue[i];
        if (!isRecord(nextBlock) || !isRecord(prevBlock)) {
          continue;
        }
        const blockConfig = field.blocks.find((block) => block.slug === nextBlock.blockType);
        if (blockConfig && hasLocalizedChangeRecursive(blockConfig.fields, nextBlock, prevBlock)) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Returns true if any localized field (including inside nested groups, arrays, blocks, or tabs)
 * differs from `originalDoc`.
 */
export function hasAnyLocalizedFieldChanged(options: {
  data: Record<string, unknown>;
  fields: readonly Field[];
  originalDoc: Record<string, unknown> | undefined;
}): boolean {
  return hasLocalizedChangeRecursive(options.fields, options.data, options.originalDoc);
}

function assertOnlyLocalizedRecursive(
  fields: readonly Field[],
  currentData: Record<string, unknown>,
  currentOriginal: Record<string, unknown> | undefined,
  allowedNonLocalizedFields: ReadonlySet<string>,
  errorMessage: string,
  depth: number,
): void {
  for (const field of fields) {
    if (field.type === 'row' || field.type === 'collapsible') {
      assertOnlyLocalizedRecursive(
        field.fields,
        currentData,
        currentOriginal,
        allowedNonLocalizedFields,
        errorMessage,
        depth,
      );
      continue;
    }

    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        if ('name' in tab && tab.name) {
          if (tab.localized) {
            continue;
          }
          const nextTab = currentData[tab.name];
          if (nextTab === undefined) {
            continue;
          }
          if (!isRecord(nextTab)) {
            throw new APIError(
              `${errorMessage} Field "${tab.name}" cannot be modified by translators.`,
              403,
              undefined,
              true,
            );
          }
          const prevTab = currentOriginal?.[tab.name];
          assertOnlyLocalizedRecursive(
            tab.fields,
            nextTab,
            isRecord(prevTab) ? prevTab : undefined,
            allowedNonLocalizedFields,
            errorMessage,
            depth + 1,
          );
        } else {
          assertOnlyLocalizedRecursive(
            tab.fields,
            currentData,
            currentOriginal,
            allowedNonLocalizedFields,
            errorMessage,
            depth,
          );
        }
      }
      continue;
    }

    if (!('name' in field) || !field.name) {
      continue;
    }

    if ('localized' in field && field.localized) {
      continue;
    }

    if (
      depth === 0 &&
      (SYSTEM_IGNORED_KEYS.has(field.name) || allowedNonLocalizedFields.has(field.name))
    ) {
      continue;
    }

    const nextValue = currentData[field.name];
    if (nextValue === undefined) {
      continue;
    }
    const prevValue = currentOriginal?.[field.name];

    if (field.type === 'group') {
      if (!isRecord(nextValue)) {
        if (!areFieldValuesEqual(field, nextValue, prevValue)) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        continue;
      }
      assertOnlyLocalizedRecursive(
        field.fields,
        nextValue,
        isRecord(prevValue) ? prevValue : undefined,
        allowedNonLocalizedFields,
        errorMessage,
        depth + 1,
      );
      continue;
    }

    if (field.type === 'array') {
      const prevArray = Array.isArray(prevValue) ? prevValue : [];
      if (!Array.isArray(nextValue) || nextValue.length !== prevArray.length) {
        throw new APIError(
          `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
          403,
          undefined,
          true,
        );
      }
      for (let i = 0; i < nextValue.length; i += 1) {
        const nextRow = nextValue[i];
        const prevRow = prevArray[i];
        if (!isRecord(nextRow) || !isRecord(prevRow)) {
          if (!deepEqual(nextRow, prevRow)) {
            throw new APIError(
              `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
              403,
              undefined,
              true,
            );
          }
          continue;
        }
        if (nextRow.id !== undefined && prevRow.id !== undefined && nextRow.id !== prevRow.id) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        assertOnlyLocalizedRecursive(
          field.fields,
          nextRow,
          prevRow,
          allowedNonLocalizedFields,
          errorMessage,
          depth + 1,
        );
      }
      continue;
    }

    if (field.type === 'blocks') {
      const prevBlocks = Array.isArray(prevValue) ? prevValue : [];
      if (!Array.isArray(nextValue) || nextValue.length !== prevBlocks.length) {
        throw new APIError(
          `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
          403,
          undefined,
          true,
        );
      }
      for (let i = 0; i < nextValue.length; i += 1) {
        const nextBlock = nextValue[i];
        const prevBlock = prevBlocks[i];
        if (!isRecord(nextBlock) || !isRecord(prevBlock)) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        if (nextBlock.blockType !== prevBlock.blockType) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        if (
          nextBlock.id !== undefined &&
          prevBlock.id !== undefined &&
          nextBlock.id !== prevBlock.id
        ) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        const blockConfig = field.blocks.find((block) => block.slug === nextBlock.blockType);
        if (!blockConfig) {
          throw new APIError(
            `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
            403,
            undefined,
            true,
          );
        }
        assertOnlyLocalizedRecursive(
          blockConfig.fields,
          nextBlock,
          prevBlock,
          allowedNonLocalizedFields,
          errorMessage,
          depth + 1,
        );
      }
      continue;
    }

    if (!areFieldValuesEqual(field, nextValue, prevValue)) {
      throw new APIError(
        `${errorMessage} Field "${field.name}" cannot be modified by translators.`,
        403,
        undefined,
        true,
      );
    }
  }
}

/**
 * Throws 403 if any non-localized field outside `allowedNonLocalizedFields` changed, or if
 * rows/blocks were added, removed, or reordered in non-localized arrays/blocks.
 */
export function assertOnlyLocalizedFieldsChanged(options: {
  allowedNonLocalizedFields?: ReadonlySet<string>;
  data: Record<string, unknown>;
  errorMessage: string;
  fields: readonly Field[];
  originalDoc: Record<string, unknown> | undefined;
}): void {
  assertOnlyLocalizedRecursive(
    options.fields,
    options.data,
    options.originalDoc,
    options.allowedNonLocalizedFields ?? new Set(),
    options.errorMessage,
    0,
  );
}

/**
 * Grants create access to `global-admin`, `global-editor`, or Country Editors for the target tenant.
 */
export function createEditorCreateAccess(): Access {
  return ({ req, data }) => {
    if (!isUserWithRoles(req.user)) {
      return false;
    }
    if (isGlobalAdmin(req.user) || isGlobalEditor(req.user)) {
      return true;
    }
    const tenantId = extractRelationId((data as { tenant?: unknown } | undefined)?.tenant);
    if (tenantId !== null) {
      return canEditTenant(req.user, tenantId);
    }
    return getEditableTenantIds(req.user).length > 0;
  };
}

/**
 * Grants update access to `global-admin`, `global-editor`, `global-translator`, or users with
 * `editor`/`translator` on matching tenants. Translator-only writes fail fast on disallowed locales.
 */
export function createEditorOrTranslatorUpdateAccess(): Access {
  return ({ req, data }) => {
    if (!isUserWithRoles(req.user)) {
      return false;
    }
    if (
      isTranslatorOnly(req.user) &&
      data !== undefined &&
      !canTranslateLocale(req.user, req.locale)
    ) {
      return false;
    }
    return buildTenantScopedAccess(req.user, {
      allowGlobalRoles: ['global-editor', 'global-translator'],
      allowTenantRoles: ['editor', 'translator'],
    });
  };
}

/**
 * Enforces editor/translator boundaries on non-editorial collections (`media`, `site-settings`,
 * `navigation`), including strict `allowedLocales` checks and localized-only field diffs.
 */
export function createTranslatorBeforeChangeGuard(options: {
  allowedNonLocalizedFields?: readonly string[];
  blockUploadFile?: boolean;
  collectionSlug: 'media' | 'site-settings' | 'navigation';
}): CollectionBeforeChangeHook {
  const allowedSet = new Set(options.allowedNonLocalizedFields ?? []);

  return ({ data, originalDoc, operation, req }) => {
    if (!req.user || !isUserWithRoles(req.user)) {
      return data;
    }

    const original = originalDoc as Record<string, unknown> | undefined;
    const tenantId = extractRelationId(data.tenant ?? original?.tenant);

    if (isGlobalAdmin(req.user) || canEditTenant(req.user, tenantId)) {
      return data;
    }

    if (operation === 'create') {
      throw new APIError(
        `Only Admins and Editors can create ${options.collectionSlug} records.`,
        403,
        undefined,
        true,
      );
    }

    if (!canTranslateTenant(req.user, tenantId)) {
      throw new APIError(
        `You do not have permission to modify ${options.collectionSlug}.`,
        403,
        undefined,
        true,
      );
    }

    if (!canTranslateLocale(req.user, req.locale)) {
      throw new APIError(
        'Translators may only update their assigned locales.',
        403,
        undefined,
        true,
      );
    }

    if (options.blockUploadFile && req.file) {
      throw new APIError('Translators cannot replace media files.', 403, undefined, true);
    }

    const collectionConfig = req.payload.collections[options.collectionSlug]?.config;
    if (collectionConfig) {
      assertOnlyLocalizedFieldsChanged({
        allowedNonLocalizedFields: allowedSet,
        data,
        errorMessage: `Translators may only update localized fields on ${options.collectionSlug}.`,
        fields: collectionConfig.fields,
        originalDoc: original,
      });
    }

    return data;
  };
}
