// Walks every section type's zod schema and prints, as JSON, each string field
// and whether it has a maximum length. Run as a child of contracts.mjs
// (`section fields are capped`), which stays synchronous: importing the .ts
// schema is async, and Node's type stripping writes a warning to stderr that has
// no place in the verify report.
//
// Reads src/schema/sections.ts itself — the same module content.config.ts
// builds the pages collection from — so a field the walker cannot see is a
// field no page can use either.

import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { z } from 'zod';

const { baseSections } = await import(pathToFileURL(resolve('src/schema/sections.ts')).href);
const { projectSections } = await import(pathToFileURL(resolve('src/schema/project-sections.ts')).href);

/* The collection's `image()` is a custom type. The walker hands the schema a
   marked stand-in, so that one custom type is known to be a picture and any
   OTHER custom, any or unknown is reported as untyped. */
const IMAGE = z.custom(() => true);
const image = () => IMAGE;

const fields = [];
const untyped = [];

function walk(schema, path) {
  if (schema === IMAGE) return;
  const def = schema._zod.def;
  switch (def.type) {
    case 'string':
      fields.push({ path, max: schema.maxLength ?? null });
      return;
    case 'object':
      for (const [key, child] of Object.entries(def.shape)) walk(child, path ? `${path}.${key}` : key);
      return;
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'readonly':
    case 'catch':
    case 'nonoptional':
      walk(def.innerType, path);
      return;
    case 'array':
      walk(def.element, `${path}[]`);
      return;
    case 'union':
      def.options.forEach((option, i) => walk(option, `${path}|${i}`));
      return;
    case 'pipe':
      walk(def.in, path);
      walk(def.out, path);
      return;
    case 'tuple':
      def.items.forEach((item, i) => walk(item, `${path}[${i}]`));
      return;
    case 'record':
      walk(def.valueType, `${path}{}`);
      return;
    case 'lazy':
      walk(def.getter(), path);
      return;
    case 'any':
    case 'unknown':
    case 'custom':
      untyped.push({ path, type: def.type });
      return;
    default:
      // literal, enum, boolean, number, date, transform: no free text.
      return;
  }
}

const types = [];
for (const [origin, list] of [
  ['base', baseSections(image)],
  ['project', projectSections(image)],
]) {
  for (const schema of list) {
    const type = schema._zod.def.shape.type._zod.def.values[0];
    types.push({ type, origin });
    walk(schema, type);
  }
}

process.stdout.write(JSON.stringify({ types, fields, untyped }));
