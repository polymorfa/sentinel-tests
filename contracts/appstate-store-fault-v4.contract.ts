// Ordinary executable shared assertions. Inputs/expectations are synthetic and implementation-independent.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
}
export const operation = 'wa.app-state.authenticated-store-fault@4';
const fixture = {
  base: {
    collection: 'regular_high',
    keys: [
      {
        id: {
          $type: 'bytes',
          base64: 'AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
        },
        data: {
          $type: 'bytes',
          base64: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=',
        },
      },
    ],
    inspectIndexMacs: [
      {
        $type: 'bytes',
        base64: 'iyavGezLHzn7YZrsvb+W+TjfYiSBIHhAdx+mIDSNBg8=',
      },
      {
        $type: 'bytes',
        base64: 'tv+mzleNjGjKAPOWbXpS9dTWjW3wSJbtgHw8c61vjZs=',
      },
    ],
    inspectChats: ['15550000001-1700000001@g.us', '15550000002-1700000002@g.us'],
  },
  initialState: {
    version: '0',
    hash: {
      $type: 'bytes',
      base64:
        'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    },
    macs: [null, null],
  },
  initialRows: [
    {
      jid: '15550000001-1700000001@g.us',
      present: true,
      expirationSeconds: 0,
    },
    {
      jid: '15550000002-1700000002@g.us',
      present: true,
      expirationSeconds: 0,
    },
  ],
  cases: [
    {
      id: 'snapshot/order-01/none',
      kind: 'snapshot',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'snapshot/order-01/second-chat-setting-write-once@1',
      kind: 'snapshot',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'second-chat-setting-write-once@1',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'fault-conserve',
          state: {
            version: '0',
            hash: {
              $type: 'bytes',
              base64:
                'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            },
            macs: [null, null],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'snapshot/order-01/second-mutation-mac-store-write-once@1',
      kind: 'snapshot',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'second-mutation-mac-store-write-once@1',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'fault-conserve',
          state: {
            version: '0',
            hash: {
              $type: 'bytes',
              base64:
                'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            },
            macs: [null, null],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'snapshot/order-10/none',
      kind: 'snapshot',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'snapshot/order-10/second-chat-setting-write-once@1',
      kind: 'snapshot',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'second-chat-setting-write-once@1',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'fault-conserve',
          state: {
            version: '0',
            hash: {
              $type: 'bytes',
              base64:
                'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            },
            macs: [null, null],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'snapshot/order-10/second-mutation-mac-store-write-once@1',
      kind: 'snapshot',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'second-mutation-mac-store-write-once@1',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'fault-conserve',
          state: {
            version: '0',
            hash: {
              $type: 'bytes',
              base64:
                'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            },
            macs: [null, null],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-01/none',
      kind: 'patch',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-01/second-chat-setting-write-once@1',
      kind: 'patch',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'second-chat-setting-write-once@1',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'fault-conserve',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-01/second-mutation-mac-store-write-once@1',
      kind: 'patch',
      order: [0, 1],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'second-mutation-mac-store-write-once@1',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'fault-conserve',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-10/none',
      kind: 'patch',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCogTlgorwJJp7xoJaj2pyLtFQSGp4b4mRghN/9Nn+loMDgyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-10/second-chat-setting-write-once@1',
      kind: 'patch',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCogTlgorwJJp7xoJaj2pyLtFQSGp4b4mRghN/9Nn+loMDgyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'second-chat-setting-write-once@1',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCogTlgorwJJp7xoJaj2pyLtFQSGp4b4mRghN/9Nn+loMDgyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'fault-conserve',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
    {
      id: 'patch/order-10/second-mutation-mac-store-write-once@1',
      kind: 'patch',
      order: [1, 0],
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCogTlgorwJJp7xoJaj2pyLtFQSGp4b4mRghN/9Nn+loMDgyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'second-mutation-mac-store-write-once@1',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCogTlgorwJJp7xoJaj2pyLtFQSGp4b4mRghN/9Nn+loMDgyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      stages: [
        {
          phase: 'success',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'fault-conserve',
          state: {
            version: '1',
            hash: {
              $type: 'bytes',
              base64:
                'bYARO2dUtkt3gVRL3HdYCJyovLvhwJnGH5E+kxmM2OB2NjA3VBppoVQWHqmpv6RNd9tFOuzCqmUL6FQITySDeMIRqewrwItxP5om9DzAPefjhnanm8TdSpvZFKqW/Lg0nQs5I6GPFoZnReBYjUFSlQhxFncPDjeEK6Veo+TBe7Y=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: '/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EE=',
              },
              {
                $type: 'bytes',
                base64: 'Vb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTI=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 0,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 0,
            },
          ],
        },
        {
          phase: 'success',
          state: {
            version: '2',
            hash: {
              $type: 'bytes',
              base64:
                'OYBRxnAAXGlSD78WBZRg1DBT4JHu+IOVFPM8SFm/4BZUJgcsP3nkyojrEbFK6S9l6NNd/9KfncYmOf0bUqJPWYz2DJ9uiOk/S2X3UWKdYGgvo0f/fxtVN9dS+ivwYZnT+LXLTpz02lBby84JywO2U825EG9aMeoDPKWvy5FmdRM=',
            },
            macs: [
              {
                $type: 'bytes',
                base64: 't7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXo=',
              },
              {
                $type: 'bytes',
                base64: 'TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0=',
              },
            ],
          },
          rows: [
            {
              jid: '15550000001-1700000001@g.us',
              present: true,
              expirationSeconds: 4102444800,
            },
            {
              jid: '15550000002-1700000002@g.us',
              present: true,
              expirationSeconds: 4102448400,
            },
          ],
        },
      ],
      seed: '0x53454e34',
    },
  ],
  seed: '0x53454e34',
};
export const storeFaultV4Domain = {
  seed: fixture.seed,
  units: ['snapshot', 'patch'],
  recordOrders: [
    [0, 1],
    [1, 0],
  ],
  faults: ['none', 'second-chat-setting-write-once@1', 'second-mutation-mac-store-write-once@1'],
  caseCount: 12,
  stepCount: 26,
  proof: false,
  serverAcceptance: false,
};
export function authenticatedStoreFaultV4Suite({ contractTest }: API) {
  return {
    id: 'wa.app-state-authenticated-store-fault-v4',
    version: 1,
    tests: fixture.cases.map((c) =>
      contractTest('wa.app-state.store-fault/' + c.id + '@4', async ({ subject, assert }) => {
        const value = (await subject.invoke(operation, {
          ...fixture.base,
          steps: c.steps,
        } as Value)) as any;
        const actual: Value[] = [],
          expected: Value[] = [];
        const check = (stage: string, property: string, got: unknown, want: unknown) => {
          const present = (x: unknown): Value =>
            x === undefined ? { present: false } : { present: true, value: x as Value };
          actual.push({ stage, property, observation: present(got) });
          expected.push({ stage, property, observation: present(want) });
        };
        check('case', 'step-count', value.steps?.length, c.steps.length);
        let state: unknown = fixture.initialState,
          rows: unknown = fixture.initialRows;
        for (let i = 0; i < c.steps.length; i++) {
          const input = c.steps[i]!,
            want = c.stages[i]!,
            s = value.steps?.[i],
            stage = 'step/' + i + '/' + input.kind;
          check(stage, 'before-version-hash-twoMACs', s?.before, state);
          check(stage, 'before-two-real-chat-rows', s?.beforePublication?.chatMuteRows, rows);
          check(stage, 'after-version-hash-twoMACs', s?.after, want.state);
          check(stage, 'cold-version-hash-twoMACs', s?.afterReopen, want.state);
          check(stage, 'after-two-real-chat-rows', s?.afterPublication?.chatMuteRows, want.rows);
          check(stage, 'cold-two-real-chat-rows', s?.reopenedPublication?.chatMuteRows, want.rows);
          check(stage, 'trigger-removed', s?.fault?.removed, true);
          check(stage, 'cold-trigger-absent', s?.fault?.absentAfterColdReopen, true);
          check(stage, 'fault-fired-once', s?.fault?.fired, input.fault === 'none' ? 0 : 1);
          const success = (events: unknown) =>
            Array.isArray(events)
              ? events
                  .filter((e) => e?.kind === 'app-state' || e?.kind === 'mute')
                  .map((e) => e.kind)
              : undefined;
          if (want.phase === 'fault-conserve') {
            // Failure-discard obligation, NOT a claim about current source policy or public WhatsApp semantics.
            // Keep actual accepted/rejected status, error cause and all events in the retained observation.
            check(
              stage,
              'SQL-metadata-and-all-selected-MACrows-conserved',
              s?.afterSQL,
              s?.beforeSQL,
            );
            check(stage, 'cold-selected-SQL-conserved', s?.coldSQL, s?.beforeSQL);
            check(stage, 'no-queued-success-publication', success(s?.afterPublication?.events), []);
            check(
              stage,
              'no-dispatched-success-publication',
              success(s?.afterPublication?.dispatchedEvents),
              [],
            );
          } else {
            check(stage, 'successful-status', s?.status, 'accepted');
            check(stage, 'successful-error-class', s?.errorClass, null);
            check(stage, 'success-events-observed', success(s?.afterPublication?.events), [
              'app-state',
              'mute',
              'app-state',
              'mute',
            ]);
            check(
              stage,
              'no-uninvoked-success-dispatch',
              success(s?.afterPublication?.dispatchedEvents),
              [],
            );
            check(stage, 'cold-selected-SQL-matches-after', s?.coldSQL, s?.afterSQL);
            check(
              stage,
              'actual-SQL-metadata-version',
              s?.afterSQL?.metadata?.version,
              want.state.version,
            );
            check(stage, 'actual-SQL-metadata-hash', s?.afterSQL?.metadata?.hash, want.state.hash);
          }
          state = want.state;
          rows = want.rows;
        }
        // Complete trace collected before asserting; no early assertion hides later retry/cold-state evidence.
        assert.equal({ checks: actual }, { checks: expected });
      }),
    ),
  };
}
