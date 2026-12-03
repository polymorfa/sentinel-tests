// ARTIFACT-ONLY DRAFT. No library-specific acceptance branch or native expectation input.
type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(a: unknown, b: unknown): void };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
}
export const operation = 'wa.signal.client-identity-failure-state@1';
const fixture = {
  identityPrivate: '58c9fb2ec2c6b13e279e7db57ce837c02aac1531504f71130d167cc8fb25a857',
  signedPrivate: '888b3f14aff80e36bb2d2cc26a72da2e1a99330962f5066c7c1dded1262ca665',
  signedId: 14983230,
  initialOneTimePrivate: '88d9a12e7b03afdac42e49ec9d4e5488e1b1e6d48c6eef6029e45dec09a9d562',
  initialOneTimeId: 4611143,
  reservedOneTimePrivate: '77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a',
  reservedOneTimeId: 4611144,
  ownRegistrationId: 0,
} as const;
const cases = [
  [
    'published-old-continuation',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'B', 'reopen'],
    null,
  ],
  [
    'same-identity-mac-warm-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828228b25030bec09207',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reject', 'B', 'reopen'],
    'no-valid-sessions',
  ],
  [
    'same-identity-mac-cold-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828228b25030bec09207',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reopen', 'reject', 'reopen', 'B', 'reopen'],
    'no-valid-sessions',
  ],
  [
    'changed-identity-auth-warm-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'prekey',
        wire: '3308c8b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a2105de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f22d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828328b25030bec09207',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reject', 'B', 'reopen'],
    'policy-dependent-trust-or-auth',
  ],
  [
    'changed-identity-auth-cold-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'prekey',
        wire: '3308c8b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a2105de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f22d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828328b25030bec09207',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reopen', 'reject', 'reopen', 'B', 'reopen'],
    'policy-dependent-trust-or-auth',
  ],
  [
    'malformed-identity-type-cold-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21040a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828328b25030bec09207',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reject', 'reopen', 'B', 'reopen'],
    'wire-key-type',
  ],
  [
    'empty-prekey-cold-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'prekey',
        wire: '',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reject', 'reopen', 'B', 'reopen'],
    'short-frame',
  ],
  [
    'prefix32-prekey-cold-recovery',
    [
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
      },
      {
        kind: 'prekey',
        wire: '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f9',
      },
      {
        kind: 'reopen',
      },
      {
        kind: 'message',
        wire: '330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f6188283',
      },
      {
        kind: 'reopen',
      },
    ],
    ['A', 'reject', 'reopen', 'B', 'reopen'],
    'protobuf',
  ],
] as const;
const knownPlaintexts = {
  A: '0a0141800000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  B: '0a0142800000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
} as const;
const oldIdentity = '050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a223722';
function object(v: unknown): Record<string, any> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('client-observation-object');
  return v as Record<string, any>;
}
export function signalClientFailureStateSuite({ contractTest }: API) {
  const tests = [];
  for (const autoTrustIdentity of [false, true])
    for (const [name, steps, expected, rejection] of cases) {
      tests.push(
        contractTest(
          `wa.signal.client-identity-failure-state/autotrust-${autoTrustIdentity}/${name}@1`,
          async ({ subject, assert }) => {
            const request: Value = {
              fixture: { ...fixture },
              autoTrustIdentity,
              steps: steps.map((step) => ({ ...step })),
            };
            const value = object(await subject.invoke(operation, request));
            const actualTrace: unknown[] = [],
              expectedTrace: unknown[] = [];
            let stage = 'configuration';
            const present = (v: unknown) =>
              v === undefined ? { present: false } : { present: true, value: v };
            const check = (property: string, actual: unknown, wanted: unknown) => {
              actualTrace.push({ stage, property, observation: present(actual) });
              expectedTrace.push({ stage, property, observation: present(wanted) });
            };
            check('selected-model', value.model, {
              autoTrustIdentity,
              enableDecryptedEventBuffer: false,
              rawPaddingVersion: 3,
              sessionful: true,
            });
            check('initial-session-count', value.initial.sql.session.length, 0);
            check('initial-identity-count', value.initial.sql.identity.length, 0);
            check('initial-prekey-count', value.initial.sql.prekey.length, 2);
            check('step-count', value.steps.length, steps.length);
            let previous = value.initial;
            for (let i = 0; i < steps.length; i++) {
              stage = `step/${i}/${steps[i]!.kind}`;
              const item = object(value.steps[i]),
                want = expected[i];
              check('before-state-continuity', item.before.sql, previous.sql);
              check('actual-step-kind', item.kind, steps[i]!.kind);
              if (want === 'reopen') {
                check('cold-reopen-status', item.status, 'reopened');
                check('cold-state-conservation', item.after.sql, item.before.sql);
                check('cold-has-no-plaintext-field', Object.hasOwn(item, 'plaintextHex'), false);
              } else if (want === 'reject') {
                check('rejection-status', item.status, 'rejected');
                check(
                  'rejection-has-no-plaintext-field',
                  Object.hasOwn(item, 'plaintextHex'),
                  false,
                );
                const wantedClass =
                  rejection === 'policy-dependent-trust-or-auth'
                    ? autoTrustIdentity
                      ? 'no-valid-sessions'
                      : 'untrusted-identity'
                    : rejection;
                check('source-error-class', item.errorClass, wantedClass);
                check('failure-state-conservation', item.after.sql, item.before.sql);
              } else {
                check('known-message-status', item.status, 'accepted');
                check(
                  'known-message-plaintext',
                  item.plaintextHex,
                  knownPlaintexts[want as 'A' | 'B'],
                );
                check('accepted-session-count', item.after.sql.session.length, 1);
                check('accepted-identity-count', item.after.sql.identity.length, 1);
                check(
                  'coherent-session-identity',
                  item.after.semantic.sessionRemoteIdentityHex,
                  oldIdentity,
                );
                check(
                  'coherent-stored-identity',
                  item.after.semantic.storedIdentityHex,
                  oldIdentity.slice(2),
                );
                check(
                  'reserved-prekey-retained',
                  item.after.sql.prekey.map((x: any) => x.id),
                  [fixture.reservedOneTimeId],
                );
              }
              previous = item.after;
            }
            stage = 'final';
            check('final-state-continuity', value.final.sql, previous.sql);
            // Build the entire trace before the first assertion, including recovery
            // after an earlier conservation mismatch. One failed trace is not a pass
            // for its other properties; the full observations remain in diagnostics.
            assert.equal({ checks: actualTrace }, { checks: expectedTrace });
          },
        ),
      );
    }
  return { id: 'wa.signal.client-identity-failure-state', version: 2, tests };
}
