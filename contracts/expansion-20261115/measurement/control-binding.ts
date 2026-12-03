import { measurementScope } from './wire-measurement.contract.ts';
import { digest } from '../../../support/conformance/runner.ts';
import { bytes, readBytes, type Value } from '../../../support/conformance/values.ts';
import type { Binding } from '../../../support/conformance/protocol.ts';

/** Independent synthetic grammar control, never admitted as original/library execution. */
export function createMeasurementControl(
  mutant: 'none' | 'last-byte' | 'empty-null' | 'length-byte' | 'error' = 'none',
): Binding {
  return {
    target: {
      id: 'measurement-control',
      kind: 'authored-fixture',
      pin: 'literal-wap-model@1',
      bindingSha256: digest('measurement-control-' + mutant),
      operations: [...measurementScope.operations],
      limitations: ['Authored synthetic unit control only.'],
    },
    async invoke(operation, input) {
      if (mutant === 'error') throw Error('synthetic-infrastructure');
      let value: Value;
      if (operation === 'wa.node.encode@1') {
        const node = (input as Record<string, Value>).node as Record<string, Value>;
        const tag = new TextEncoder().encode(node.tag as string);
        const out = [0, 248, node.content === null ? 1 : 2, 252, tag.length, ...tag];
        if (node.content !== null) {
          const data = readBytes(node.content),
            n = data.length;
          if (n < 256) out.push(252, n);
          else out.push(253, (n >>> 16) & 15, (n >>> 8) & 255, n & 255);
          out.push(...data);
          if (mutant === 'last-byte' && n) out[out.length - 1]! ^= 1;
          if (mutant === 'length-byte') out[tag.length + 6]! ^= 1;
        }
        value = bytes(Uint8Array.from(out));
      } else {
        const inputBytes = readBytes((input as Record<string, Value>).bytes),
          view = new DataView(inputBytes.buffer, inputBytes.byteOffset, inputBytes.byteLength);
        const tagLength = view.getUint8(4),
          tag = new TextDecoder().decode(inputBytes.subarray(5, 5 + tagLength));
        let content: Value = null;
        if (inputBytes[2] === 2) {
          const offset = 5 + tagLength,
            header = inputBytes[offset] === 252 ? 2 : 4;
          content = bytes(inputBytes.subarray(offset + header));
          if (mutant === 'empty-null' && inputBytes.length === offset + header) content = null;
        }
        value = { tag, attrs: [], content };
      }
      return { value, evidence: { kind: 'synthetic-control', isolated: false } };
    },
  };
}
