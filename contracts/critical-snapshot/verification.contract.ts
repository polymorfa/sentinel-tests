// Synthetic independent protobuf/AES-CBC/HKDF/HMAC/LTHash fixtures. Target adapters receive no assertions or expected values.
// MAC/hash verification and persistence requirements are separate from unobserved application-event publication.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Context = {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
};
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
const base = {
  collection: 'critical_block',
  keys: [
    {
      id: { $type: 'bytes', base64: 'AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=' },
      data: { $type: 'bytes', base64: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=' },
    },
  ],
  inspectIndexMacs: [{ $type: 'bytes', base64: 'jm36heuhhmQaAXg9M45MZJLBgJkHfEtz6SGujRuyt8o=' }],
};
const cases = [
  {
    id: 'authenticated-snapshot-and-patch',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD/C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'accepted',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'xRUjukV7YM+tP+RAkO872/k/t8BWmCHixCd4M5VKMoHnIsz7y8DTXErD9JeCXRmMFl1wGqXmAW3jhdvW1ZjvAq7i6EGyafkiwbOXun5GfUgvQv2m5RYfVIhBZ04a6yBsj/M8IhRj/KPPcaoaXZtVt21VaGjx5hTRJ165PO2B/40=',
          },
          macs: [{ $type: 'bytes', base64: 'VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4Y=' }],
        },
        mutationCount: 1,
      },
    ],
  },
  {
    id: 'snapshot-mac-tamper-and-recovery',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD3dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'snapshot-mac',
      },
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
    ],
  },
  {
    id: 'snapshot-ciphertext-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAAAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'content-mac',
      },
    ],
  },
  {
    id: 'snapshot-index-mac-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCPbfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'index-mac',
      },
    ],
  },
  {
    id: 'snapshot-value-mac-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jwGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'snapshot-mac',
      },
    ],
  },
  {
    id: 'snapshot-missing-key',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiAAAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'key-unavailable',
      },
    ],
  },
  {
    id: 'malformed-protobuf',
    steps: [{ kind: 'snapshot', data: { $type: 'bytes', base64: 'CoA=' }, fault: 'none' }],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
        errorClass: 'protobuf',
      },
    ],
  },
  {
    id: 'truncated-record-reject-without-panic',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARJPCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEgUKAwECAxoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBog9nUTunnKulma7EbVEZ1h4Mtva7Ts4EmQSDVVKQBglfsiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'rejected',
        state: {
          version: '0',
          hash: {
            $type: 'bytes',
            base64:
              'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
          },
          macs: [null],
        },
      },
    ],
  },
  {
    id: 'patch-snapshot-mac-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPNO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD20zdT8z6OzwvSJW1hDmoP5qof5CvC3gHGzmJKRLZTZDIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'rejected',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        errorClass: 'snapshot-mac',
      },
    ],
  },
  {
    id: 'patch-mac-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD+C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'rejected',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        errorClass: 'patch-mac',
      },
    ],
  },
  {
    id: 'patch-ciphertext-tamper',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAMCAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD/C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'rejected',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        errorClass: 'content-mac',
      },
    ],
  },
  {
    id: 'synthetic-storage-fault-no-partial-publication',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD/C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'fail-mac-insert',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'rejected',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
      },
    ],
  },
  {
    id: 'requires-replay-rejection-at-decode-boundary',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAiIgT4z7D3tLRRm3JMFE4K/2rDo2UEhlBbqUrFxZaGgjyNoqIBKaVUkjUM7enhcHJgy4yBWooNiJNg/Hvb93T60WAIHIMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAiIgT4z7D3tLRRm3JMFE4K/2rDo2UEhlBbqUrFxZaGgjyNoqIBKaVUkjUM7enhcHJgy4yBWooNiJNg/Hvb93T60WAIHIMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'accepted',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 0,
      },
      {
        status: 'rejected',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
      },
    ],
  },
  {
    id: 'requires-no-version-rollback-at-decode-boundary',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAiIgT4z7D3tLRRm3JMFE4K/2rDo2UEhlBbqUrFxZaGgjyNoqIBKaVUkjUM7enhcHJgy4yBWooNiJNg/Hvb93T60WAIHIMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIASIg9nUTunnKulma7EbVEZ1h4Mtva7Ts4EmQSDVVKQBglfsqIAm2arOo4PR+Q8Tjjar80gqTOqvsVXqI3CAwmaA19XASMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'accepted',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 0,
      },
      {
        status: 'rejected',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
      },
    ],
  },
  {
    id: 'ordered-empty-patches',
    steps: [
      {
        kind: 'snapshot',
        data: {
          $type: 'bytes',
          base64:
            'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAiIgT4z7D3tLRRm3JMFE4K/2rDo2UEhlBbqUrFxZaGgjyNoqIBKaVUkjUM7enhcHJgy4yBWooNiJNg/Hvb93T60WAIHIMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
      {
        kind: 'patch',
        data: {
          $type: 'bytes',
          base64:
            'CgIIAyIgonXogaK5hGtdvixjsvhiGqO0C1fK3w0T7QvRAnJxqtgqILNMlgqq1aOorHWl4iUxgQOdjUuzshDeauxxIOOQecmsMiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
        },
        fault: 'none',
      },
    ],
    expected: [
      {
        status: 'accepted',
        state: {
          version: '1',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 1,
      },
      {
        status: 'accepted',
        state: {
          version: '2',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 0,
      },
      {
        status: 'accepted',
        state: {
          version: '3',
          hash: {
            $type: 'bytes',
            base64:
              'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
          },
          macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
        },
        mutationCount: 0,
      },
    ],
  },
];
export function criticalSnapshotSuite({ contractTest }: API) {
  return {
    id: 'wa.app-state-snapshot-verification',
    version: 1,
    tests: cases.map((c) =>
      contractTest('wa.app-state.verify-sequence/' + c.id + '@1', async ({ subject, assert }) => {
        const observed = (await subject.invoke('wa.app-state.verify-sequence@1', {
          ...base,
          steps: c.steps,
        })) as { steps: Record<string, Value>[] };
        assert.equal(observed.steps.length, c.expected.length);
        for (let i = 0; i < c.expected.length; i++) {
          const actual = observed.steps[i]!,
            expected = c.expected[i]!;
          assert.equal(actual.status, expected.status);
          if ('errorClass' in expected) assert.equal(actual.errorClass, expected.errorClass!);
          assert.equal(actual.after, expected.state);
          assert.equal(actual.afterReopen, expected.state);
          if ('mutationCount' in expected)
            assert.equal(actual.mutationCount, expected.mutationCount!);
        }
      }),
    ),
  };
}
