// Two actual persistent chat mute rows, one action type, one authenticated unit at a time.
// Independent reference-model expectations; no whole-table, whole-batch or security proof.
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
export const operation = 'wa.app-state.authenticated-publication@3';
const fixtures = {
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
      id: 'two-mute-rows-snapshot',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'two-mute-rows-patch',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'snapshot-record-permutation',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'patch-record-order-authentication',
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
              'CgIIAhLBAQgAErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: 'rejected',
          errorClass: 'patch-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-value-mac-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TTfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIHE4Lamha3MkRvyfWz29XXMzx1c+qqfq5o4m1DGgiYHHIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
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
      expect: [
        {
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
          status: 'rejected',
          errorClass: 'content-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-value-mac-patch-recovery',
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
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeU034R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiBNftN/vj7Cozdgp8HkLWGj6WoR7nqqwtWR0nY1Fu723yogrV0RZxwYymgxwJovqPbppvwoG4N3CBWy3ll3CnPvogIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: 'rejected',
          errorClass: 'content-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-ciphertext-stale-mac-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEVERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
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
      expect: [
        {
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
          status: 'rejected',
          errorClass: 'content-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-ciphertext-stale-mac-patch-recovery',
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
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBFRERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiAPfjq/VX6nv3BUNt6KFNisEtbCxV7Nq6znPFpxVe60cCog5oUiIIlQLCnGEJ90yIeVa+r1oK2xV8/STiNA/uNnUeIyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: 'rejected',
          errorClass: 'content-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-index-mac-snapshot-recovery',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILf/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIKiilSBMu+chi20XRjZFBdGLBWQrVTS8V2H6Rd8Z8dDKIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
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
      expect: [
        {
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
          status: 'rejected',
          errorClass: 'index-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'second-index-mac-patch-recovery',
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
              'CgIIAhLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcENDQ0NDQ0NDQ0NDQ0NDQ0N58djP7KlYO6llWxxYXqgyiE3t1Lfv3az6zD3Q/N3tagvskE3WtlcdHHFwTg/ZlQ8BgtMsWpK4IzXXE8TL5ao/t7eql6HEXjEt/wkwkKdevbbwYjFWxUZ/FiBbbipxcXoaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC3/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBERERERERERERERERERERE8j3aINV+Gqhk+fICOFbApUytojI8ycOYQTx53tG6G+Mj5KBNt9fVSm1UuuXY/ND00rH/f5DIMHEFTbMZPAgIeUw34R3ontBsRvw5WFxc+zNoIG2wPnFtAwMr0qbbbjX9GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiDahaKLTdW3OUwigVXNkU7jTujpCDpu9WVAv1/xwCkCJSogPeRftMQr8lR0241p5vgT4pfbHhxKaFzwCQ3fhSve+LUyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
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
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: 'rejected',
          errorClass: 'index-mac',
        },
        {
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
          status: 'accepted',
          errorClass: null,
        },
      ],
    },
    {
      id: 'lower-version-snapshot-publication-conservation',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIA9+Or9Vfqe/cFQ23ooU2KwS1sLFXs2rrOc8WnFV7rRwIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBBQUFBQUFBQUFBQUFBQUFBFUI7LZnOGG/JoysIM/+iwfJ+RclU7iKvhUVxnB0+SfxZ2/5XIn6Hs1+pOUthBalABYXCerLnt3A2jJdcd8F27P7Lx69dIHjsM2O8bRKQ65e2/eaauCQe8xBu/BwjKthBGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcEJCQkJCQkJCQkJCQkJCQkI+xWN+NAGm1WptgZPj3+5g+zmftYTcawDEDz7pbWUDhABOmvtqZN+WlwIqK5l6FSSU1+uGbzNfxPCypsQwI+SvVb2m6AMBC3TNNzxXWarAWWJKgJqH+f97z+Ssl+snVTIaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaINDqkZPoC3bcsai3rQYHyhpQDSbFdMuM4/B1GU8i16tDIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
      ],
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: null,
          errorClass: null,
        },
      ],
      policy: 'monotonic-publication-only',
    },
    {
      id: 'lower-version-patch-publication-conservation',
      steps: [
        {
          kind: 'snapshot',
          data: {
            $type: 'bytes',
            base64:
              'CgIIAhK8AQoiCiCLJq8Z7MsfOfthmuy9v5b5ON9iJIEgeEB3H6YgNI0GDxJyCnBDQ0NDQ0NDQ0NDQ0NDQ0NDefHYz+ypWDupZVscWF6oMohN7dS3792s+sw90Pzd7WoL7JBN1rZXHRxxcE4P2ZUPAYLTLFqSuCM11xPEy+WqP7e3qpehxF4xLf8JMJCnXr228GIxVsVGfxYgW24qcXF6GiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gErwBCiIKILb/ps5XjYxoygDzlm16UvXU1o1t8EiW7YB8PHOtb42bEnIKcERERERERERERERERERERETyPdog1X4aqGT58gI4VsClTK2iMjzJw5hBPHne0bob4yPkoE2319VKbVS65dj80PTSsf9/kMgwcQVNsxk8CAh5TDfhHeie0GxG/DlYXFz7M2ggbbA+cW0DAyvSpttuNf0aIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAaIA9+Or9Vfqe/cFQ23ooU2KwS1sLFXs2rrOc8WnFV7rRwIiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
          },
          fault: 'none',
        },
        {
          kind: 'patch',
          data: {
            $type: 'bytes',
            base64:
              'CgIIARLBAQgAErwBCiIKIIsmrxnsyx85+2Ga7L2/lvk432IkgSB4QHcfpiA0jQYPEnIKcEFBQUFBQUFBQUFBQUFBQUEVQjstmc4Yb8mjKwgz/6LB8n5FyVTuIq+FRXGcHT5J/Fnb/lcifoezX6k5S2EFqUAFhcJ6sue3cDaMl1x3wXbs/svHr10geOwzY7xtEpDrl7b95pq4JB7zEG78HCMq2EEaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyASwQEIABK8AQoiCiC2/6bOV42MaMoA85ZtelL11NaNbfBIlu2AfDxzrW+NmxJyCnBCQkJCQkJCQkJCQkJCQkJCPsVjfjQBptVqbYGT49/uYPs5n7WE3GsAxA8+6W1lA4QATpr7amTflpcCKiuZehUklNfrhm8zX8TwsqbEMCPkr1W9pugDAQt0zTc8V1mqwFliSoCah/n/e8/krJfrJ1UyGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gIiDQ6pGT6At23LGot60GB8oaUA0mxXTLjOPwdRlPIterQyogYGku4o+jD3PEeA8ReJrcklY6n4uiJ7o/8Poq9rjd1ZUyIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=',
          },
          fault: 'none',
        },
      ],
      expect: [
        {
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
          status: 'accepted',
          errorClass: null,
        },
        {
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
          status: null,
          errorClass: null,
        },
      ],
      policy: 'monotonic-publication-only',
    },
  ],
};
export function authenticatedPublicationV3SuiteV2({ contractTest }: API) {
  return {
    id: 'wa.app-state-authenticated-publication-v3',
    version: 2,
    tests: fixtures.cases.map((c) =>
      contractTest(
        `wa.app-state.authenticated-publication/${c.id}@3`,
        async ({ subject, assert }) => {
          const value = (await subject.invoke(operation, {
            ...structuredClone(fixtures.base),
            steps: structuredClone(c.steps),
          })) as Record<string, any>;
          const actual: Value[] = [],
            expected: Value[] = [];
          const check = (stage: string, property: string, got: unknown, want: unknown) => {
            const present = (v: unknown): Value =>
              v === undefined ? { present: false } : { present: true, value: v as Value };
            actual.push({ stage, property, observation: present(got) });
            expected.push({ stage, property, observation: present(want) });
          };
          check('unit', 'step-count', value.steps?.length, c.steps.length);
          let previousState: unknown = fixtures.initialState,
            previousRows: unknown = fixtures.initialRows;
          for (let i = 0; i < c.steps.length; i++) {
            const step = value.steps?.[i],
              wanted = c.expect[i]!,
              stage = 'step/' + i + '/' + c.steps[i]!.kind;
            check(stage, 'before-version-hash-two-selected-MACs', step?.before, previousState);
            check(
              stage,
              'before-two-published-mute-rows',
              step?.beforePublication?.chatMuteRows,
              previousRows,
            );
            // Lower-version cases specify publication conservation only. Actual status remains in raw observation.
            // No original/canonical-specific branch or acceptance of both statuses is used to pass a fixed-status requirement.
            if (wanted.status !== null) {
              check(stage, 'source-status', step?.status, wanted.status);
              check(stage, 'source-error-class', step?.errorClass, wanted.errorClass);
            }
            check(stage, 'after-version-hash-two-selected-MACs', step?.after, wanted.state);
            check(stage, 'cold-version-hash-two-selected-MACs', step?.afterReopen, wanted.state);
            check(
              stage,
              'after-two-published-mute-rows',
              step?.afterPublication?.chatMuteRows,
              wanted.rows,
            );
            check(
              stage,
              'cold-two-published-mute-rows',
              step?.reopenedPublication?.chatMuteRows,
              wanted.rows,
            );
            previousState = step?.after;
            previousRows = step?.afterPublication?.chatMuteRows;
          }
          // Keep failed-unit and later recovery evidence in one complete trace before raising any assertion.
          assert.equal({ checks: actual }, { checks: expected });
        },
      ),
    ),
  };
}
