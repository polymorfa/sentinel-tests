/** JSON-portable values. Codecs reject lossy numbers, accessors, cycles and unknown tags. */
export type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
export type Bytes = { $type: 'bytes'; base64: string };
export const bytes = (value: Uint8Array): Bytes => ({
  $type: 'bytes',
  base64: Buffer.from(value).toString('base64'),
});
export function readBytes(value: unknown): Uint8Array {
  const tag =
    value && typeof value === 'object'
      ? Object.getOwnPropertyDescriptor(value, '$type')
      : undefined;
  const payload =
    value && typeof value === 'object'
      ? Object.getOwnPropertyDescriptor(value, 'base64')
      : undefined;
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).sort().join(',') !== '$type,base64' ||
    !tag ||
    !('value' in tag) ||
    tag.value !== 'bytes' ||
    !payload ||
    !('value' in payload) ||
    typeof payload.value !== 'string'
  )
    throw new TypeError('Expected portable bytes');
  const encoded = payload.value as string;
  if (encoded.length > 100000 || Buffer.from(encoded, 'base64').toString('base64') !== encoded)
    throw new TypeError('Noncanonical or oversized base64');
  return new Uint8Array(Buffer.from(encoded, 'base64'));
}
export function copyValue(input: unknown): Value {
  return copyData(input, true);
}
/** Receipt data is JSON, not an operation value: historical $type tags keep their original meaning. */
export function copyData(input: unknown, validateTags = false): Value {
  const seen = new Set<object>();
  let nodes = 0;
  function visit(value: unknown, depth: number): Value {
    if (++nodes > 20000 || depth > 32) throw new TypeError('Portable value budget exceeded');
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
    if (typeof value === 'number') {
      if (
        !Number.isFinite(value) ||
        Object.is(value, -0) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value))
      )
        throw new TypeError('Use a tagged value for nonportable numbers');
      return value;
    }
    if (
      !value ||
      typeof value !== 'object' ||
      seen.has(value) ||
      ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value))
    )
      throw new TypeError('Plain acyclic portable data required');
    seen.add(value);
    const out: Value[] | Record<string, Value> = Array.isArray(value) ? [] : Object.create(null);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const d = Object.getOwnPropertyDescriptor(value, String(i));
        if (!d || !('value' in d)) throw new TypeError('Dense data arrays required');
        (out as Value[]).push(visit(d.value, depth + 1));
      }
      if (Object.keys(value).length !== value.length)
        throw new TypeError('Extra array properties are not portable');
    } else
      for (const key of Object.keys(value)) {
        const d = Object.getOwnPropertyDescriptor(value, key)!;
        if (!('value' in d)) throw new TypeError('Data fields required');
        Object.defineProperty(out, key, {
          value: visit(d.value, depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
    seen.delete(value);
    if (validateTags && !Array.isArray(out) && Object.hasOwn(out, '$type')) {
      const v = out as Record<string, Value>;
      if (v.$type === 'bytes') readBytes(v);
      else if (v.$type === 'int64' || v.$type === 'uint64') {
        if (
          Object.keys(v).sort().join(',') !== '$type,decimal' ||
          typeof v.decimal !== 'string' ||
          !/^(?:0|-?[1-9]\d*)$/.test(v.decimal) ||
          v.decimal.length > 21
        )
          throw new TypeError('Canonical decimal required');
        const n = BigInt(v.decimal);
        if (
          n < (v.$type === 'int64' ? -(1n << 63n) : 0n) ||
          n > (v.$type === 'int64' ? (1n << 63n) - 1n : (1n << 64n) - 1n)
        )
          throw new TypeError('Integer range exceeded');
      } else if (v.$type === 'float64') {
        if (
          Object.keys(v).sort().join(',') !== '$type,value' ||
          !['nan', 'infinity', '-infinity', '-0'].includes(String(v.value))
        )
          throw new TypeError('Invalid tagged float');
      } else if (v.$type === 'absent') {
        if (Object.keys(v).length !== 1) throw new TypeError('Invalid absent value');
      } else throw new TypeError('Unknown portable type');
    }
    return out;
  }
  const value = visit(input, 0);
  if (Buffer.byteLength(JSON.stringify(value)) > 256000)
    throw new TypeError('Portable value byte budget exceeded');
  return value;
}
