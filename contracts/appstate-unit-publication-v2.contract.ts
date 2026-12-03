// UNIT@2: the same synthetic authenticated units, with two selected real MAC-row reads.
// This is selected-row publication verification, not whole-table/batch atomicity or a security proof.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Cell {
  status: Value;
  errorClass: Value;
  before: Value;
  after: Value;
  afterReopen: Value;
  beforePublication: Record<string, Value>;
  afterPublication: Record<string, Value>;
  reopenedPublication: Record<string, Value>;
}
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
}
const fixtures = {
  base: {
    collection: 'critical_block',
    keys: [
      {
        id: { $type: 'bytes', base64: 'AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=' },
        data: { $type: 'bytes', base64: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=' },
      },
    ],
    inspectIndexMacs: [
      { $type: 'bytes', base64: 'jm36heuhhmQaAXg9M45MZJLBgJkHfEtz6SGujRuyt8o=' },
      { $type: 'bytes', base64: 'Zapjm2Qd9wrA/y+lXakBpM9jftuLcBA/KrwpmRjoXIU=' },
    ],
  },
  cases: [
    {
      id: 'valid-multi-record-snapshot',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      failureIndex: null,
      errorClass: null,
      finalState: {
        version: '1',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'valid-multi-record-patch',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAxMTExMTExMTExMTExMTEx4HV6+XDiuLAYZfZnPUFggTvwQUKjV8jX6F0ki0OsrSgaUU6RHRAaMwhe96bUp+cxqk7s8nyB1f1UMV9FF0vO2NeZQPMzmcx75mVlnrEjInURpM/P3rBh79dUr3SdGlzZGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiBsTC7r/yKTKSZndcOc75Z+Bw4bbLq5MfM+uMPdv8n0GSIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
      ],
      failureIndex: null,
      errorClass: null,
      finalState: {
        version: '2',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-value-mac-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi5KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogoHzbyoZPAxCUVhIFFQSXCCRDCluaWJUchnxc5vuIBk8iIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      failureIndex: 0,
      errorClass: 'content-mac',
      finalState: {
        version: '1',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-value-mac-patch-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAxMTExMTExMTExMTExMTEx4HV6+XDiuLAYZfZnPUFggTvwQUKjV8jX6F0ki0OsrSgaUU6RHRAaMwhe96bUp+cxqk7s8nyB1f1UMV9FF0vO2NeZQPMzmcx75mVlnrEjInURpM/P3rBh79dUr3SdGlzZGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiBsTC7r/yKTKSZndcOc75Z+Bw4bbLq5MfM+uMPdv8n0GSIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuSm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIHDfjgzqbQ6xKF5eWqvDF5DGLFtUz71Qxhha+GxXNcmlKiDyPZwIduDWcmo1yLyIZOm3hA+QGVSyAMaAAYOMC3/alDIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
      ],
      failureIndex: 1,
      errorClass: 'content-mac',
      finalState: {
        version: '2',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-ciphertext-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDIzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      failureIndex: 0,
      errorClass: 'content-mac',
      finalState: {
        version: '1',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-ciphertext-patch-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAxMTExMTExMTExMTExMTEx4HV6+XDiuLAYZfZnPUFggTvwQUKjV8jX6F0ki0OsrSgaUU6RHRAaMwhe96bUp+cxqk7s8nyB1f1UMV9FF0vO2NeZQPMzmcx75mVlnrEjInURpM/P3rBh79dUr3SdGlzZGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiBsTC7r/yKTKSZndcOc75Z+Bw4bbLq5MfM+uMPdv8n0GSIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAyMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
      ],
      failureIndex: 1,
      errorClass: 'content-mac',
      finalState: {
        version: '2',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-index-mac-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGSqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAyMjIyMjIyMjIyMjIyMjIyaHhn8XBEEJO8GC5aecWGclzgR+xL/lphHm4esKCinSfFTBRU1QuONqlGXLbWpzreURZTz4u8SqjGipBE2QnAZy11k3I3eoXxrwf0gR8UGMEezvsL9RXDnZ9vkfJQkBSXGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gEqwBCiIKIGWqY5tkHfcKwP8vpV2pAaTPY37bi3AQPyq8KZkY6FyFEmIKYDMzMzMzMzMzMzMzMzMzMzNOcR9LawQ6m1oF6TcD1JYMl+9BtezwKN8mnTytogRrI6yyxlUJj7+EGXLrJgDufQi4KbkyaD3NJInEPN1dNfUYGXY3L7E1gm1WYejJJw86qRoiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIBogWin4BgGdDfVAHFFbErLrNDx/gwrTPetKcUZeuQfFGTUiIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      failureIndex: 0,
      errorClass: 'index-mac',
      finalState: {
        version: '1',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
    {
      id: 'late-index-mac-patch-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnAxMTExMTExMTExMTExMTEx4HV6+XDiuLAYZfZnPUFggTvwQUKjV8jX6F0ki0OsrSgaUU6RHRAaMwhe96bUp+cxqk7s8nyB1f1UMV9FF0vO2NeZQPMzmcx75mVlnrEjInURpM/P3rBh79dUr3SdGlzZGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiBsTC7r/yKTKSZndcOc75Z+Bw4bbLq5MfM+uMPdv8n0GSIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBkqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcDIyMjIyMjIyMjIyMjIyMjJoeGfxcEQQk7wYLlp5xYZyXOBH7Ev+WmEebh6woKKdJ8VMFFTVC442qUZcttanOt5RFlPPi7xKqMaKkETZCcBnLXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJcaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASsQEIABKsAQoiCiBlqmObZB33CsD/L6VdqQGkz2N+24twED8qvCmZGOhchRJiCmAzMzMzMzMzMzMzMzMzMzMzTnEfS2sEOptaBek3A9SWDJfvQbXs8CjfJp08raIEayOsssZVCY+/hBly6yYA7n0IuCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqkaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIIohm0T6QU3yAGR8ZR3aK5GPNWVTXRRkvnPAaOVep5zhKiBXznMLYQ/uOciPyciLLRfzpvstmWJrjQ4WaUIYU9W0+TIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
          },
          fault: 'none',
        },
      ],
      failureIndex: 1,
      errorClass: 'index-mac',
      finalState: {
        version: '2',
        hash: {
          $type: 'bytes',
          base64:
            'cxCMbUR+FzTeeotd2cCOEo3uQyjK0JNIVJy2ZZl74v3jCAoupWZtst7LXZqH2U+3dfEUBrez80zAN6ke/d56B6aSnBbDvzK3K02FsESO5Rp2G9JFdwAeP3hq5aAhHG0BE4DzWgWlcbsOTsb7uvtdscf07iT23UChO6/B4Z6pkZI=',
        },
        macs: [
          { $type: 'bytes', base64: 'LXWTcjd6hfGvB/SBHxQYwR7O+wv1FcOdn2+R8lCQFJc=' },
          { $type: 'bytes', base64: 'uCm5Mmg9zSSJxDzdXTX1GBl2Ny+xNYJtVmHoyScPOqk=' },
        ],
      },
    },
  ],
  initialState: {
    version: '1',
    hash: {
      $type: 'bytes',
      base64:
        'lVJ9LnSKv0GlrJj0TvTNYNlyTVpDR1Q6AY/nz1ktNxjrcnLV1WmELv3rpT9UHMez7fH7b00F85mXcNw6L3kDbRUFZvvn371ljoP5ckrMzhmxh+8ETg0SdUgRlTpkd7+FsZ2yHAY68Vt84SzUt65qA1bWYXcQDBvXPdokY0RqXJg=',
    },
    macs: [{ $type: 'bytes', base64: '15lA8zOZzHvmZWWesSMidRGkz8/esGHv11SvdJ0aXNk=' }, null],
  },
  emptyState: {
    version: '0',
    hash: {
      $type: 'bytes',
      base64:
        'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    },
    macs: [null, null],
  },
};
export const appStateUnitV2Scope = {
  recordsPerUnit: 2,
  failureRecordOrdinal: 2,
  baselineRecords: 1,
  corruptionKinds: 3,
  caseCount: 8,
  wholeBatchAtomicity: false,
  ciphertextMutationRequiresMACRejection: true,
  CBCMalformedPaddingQualified: false,
  localeFieldPresence: 'message-present-locale-omitted',
  unboundedRecordsAndSchedules: true,
  inspectedMACRows: 2,
  allStoreRowsQualified: false,
  rawTamperedIndexOutsideSelectedRowsQualified: false,
  originalConcurrentDecryptOrderQualified: false,
};
export const appStateUnitV2Operation = 'wa.app-state.unit-publication@2';
const named = (value: string) => ({ type: 'string', value });
function committed(ctx: Context, cell: Cell, state: Value, name: string) {
  ctx.assert.equal(cell.status, 'accepted');
  ctx.assert.equal(cell.after, state);
  ctx.assert.equal(cell.afterReopen, state);
  ctx.assert.equal(cell.afterPublication.persistentPushName, named(name));
  ctx.assert.equal(cell.reopenedPublication.persistentPushName, named(name));
}
function unchanged(ctx: Context, cell: Cell, errorClass: string) {
  ctx.assert.equal(cell.status, 'rejected');
  ctx.assert.equal(cell.errorClass, errorClass);
  ctx.assert.equal(cell.after, cell.before);
  ctx.assert.equal(cell.afterReopen, cell.before);
  ctx.assert.equal(
    cell.afterPublication.persistentPushName,
    cell.beforePublication.persistentPushName,
  );
  ctx.assert.equal(
    cell.reopenedPublication.persistentPushName,
    cell.beforePublication.persistentPushName,
  );
  ctx.assert.equal(cell.afterPublication.memoryPushName, cell.beforePublication.memoryPushName);
  ctx.assert.equal(cell.afterPublication.events, []);
}
export function appStateUnitV2Suite({ contractTest }: API) {
  return {
    id: 'wa.app-state-unit-publication-v2',
    version: 2,
    tests: fixtures.cases.map((c) =>
      contractTest('wa.app-state.unit-publication/' + c.id + '@2', async (ctx) => {
        const value = (await ctx.subject.invoke(appStateUnitV2Operation, {
          ...fixtures.base,
          steps: c.steps,
        })) as unknown as { steps: Cell[] };
        ctx.assert.equal(value.steps.length, c.steps.length);
        ctx.assert.equal(value.steps[0]!.before, fixtures.emptyState);
        if (c.failureIndex === 1 || c.id === 'valid-multi-record-patch')
          committed(ctx, value.steps[0]!, fixtures.initialState, 'Unit baseline');
        if (c.failureIndex !== null) unchanged(ctx, value.steps[c.failureIndex]!, c.errorClass!);
        committed(ctx, value.steps.at(-1)!, c.finalState, 'Unit committed');
      }),
    ),
  };
}
