// Synthetic unit-control Subject only. Never a WhatsApp/library execution adapter.
import type { Value } from '../../../contracts/expansion-20261115/channels-business/channels-business.contract.ts';
import { bytes, readBytes } from '../../../support/conformance/values.ts';
const absent: Value = { $type: 'absent' };
const isAbsent = (v: Value | undefined) =>
  v === undefined || !!(v && typeof v === 'object' && !Array.isArray(v) && v.$type === 'absent');
const none = (v: Value | undefined) => v === null || isAbsent(v);
const object = (v: Value | undefined): Record<string, Value> =>
  v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const orders = new Set([
  'pending',
  'processing',
  'partially_shipped',
  'shipped',
  'completed',
  'canceled',
  'payment_requested',
  'preparing_to_ship',
  'delivered',
  'confirmed',
  'delayed',
  'out_for_delivery',
  'failed',
  'refunded',
]);
const payments = new Set(['pending', 'captured', 'failed']);
export function controlModel(enabled = true) {
  return async (operation: string, input: Value): Promise<Value> => {
    const p = object(input);
    if (operation === 'wa.channels.role@1')
      return new Set(['admin', 'owner']).has(String(p.role)) && typeof p.role === 'string';
    if (operation === 'wa.channels.chat@1') {
      const n = object(p.newsletter),
        role = object(n.newsletterMembershipMetadataMixin).membershipType;
      const result: Record<string, Value> = {
        id: n.idJid!,
        name: object(n.newsletterNameMetadataMixin).nameElementValue ?? absent,
        isReadOnly: none(role) ? absent : !['owner', 'admin'].includes(String(role)),
        t: object(n.newsletterCreationTimeMetadataMixin).creationTimeValue ?? absent,
      };
      const settings = Array.isArray(n.newsletterUserSettingsMetadataMixin)
        ? n.newsletterUserSettingsMetadataMixin
        : [];
      const setting = settings.map(object).find((s) => s.type === 'MUTE_ADMIN_ACTIVITY');
      if (setting?.value === 'ON') result.muteExpiration = -1;
      if (setting?.value === 'OFF') result.muteExpiration = 0;
      return result;
    }
    if (operation === 'wa.channels.muted@1')
      return typeof p.value === 'number' && p.value + 1 === 0;
    if (operation === 'wa.channels.status-metadata@1') {
      const number = (v: Value | undefined) =>
        none(v) ? null : Number.isNaN(Number(v)) ? null : Number(v);
      return none(p.serverId) && none(p.sentTime)
        ? null
        : { lastStatusServerId: number(p.serverId), lastStatusSentTime: number(p.sentTime) };
    }
    if (operation === 'wa.channels.picture-url@1') {
      if (none(p.path) || p.path === '') return null;
      const expected: Record<string, string> = {
        '/v/a': 'https://pps.whatsapp.net/v/a',
        'v/a': 'https://pps.whatsapp.net/v/a',
        '../a': 'https://pps.whatsapp.net/a',
        '?q=1': 'https://pps.whatsapp.net/?q=1',
        '#a': 'https://pps.whatsapp.net/#a',
        'https://example.invalid/p': 'https://example.invalid/p',
        '//example.invalid/p': 'https://example.invalid/p',
      };
      if (typeof p.path !== 'string' || !(p.path in expected)) throw Error('control-domain');
      return expected[p.path]!;
    }
    if (operation === 'wa.business.catalog-validate@1') {
      const nameValid = /\S/u.test(String(p.itemName)),
        imagesValid = Array.isArray(p.images) && p.images.length > 0;
      const countryValid =
        p.isCountryOfOriginRequired !== true || /\S/u.test(String(p.countryOfOrigin));
      return {
        nameValid,
        imagesValid,
        hasBlockingError: !(nameValid && imagesValid && countryValid),
      };
    }
    if (operation === 'wa.business.numeric@1') {
      const text = String(p.text);
      if (!text) return true;
      // Character/decimal-count oracle, not the target's regular expression.
      return (
        [...text].every((c) => c === '.' || (c >= '0' && c <= '9')) &&
        [...text].filter((c) => c === '.').length <= 1 &&
        text !== '.'
      );
    }
    if (operation === 'wa.business.attachment@1') {
      if (none(p.data)) return true;
      const data = object(p.data);
      return !none(data.file) && ['image', 'video'].includes(String(data.mediaType));
    }
    if (operation === 'wa.business.bid-ceiling@1')
      return !none(p.bid) && !none(p.ceiling) && Number(p.bid) - Number(p.ceiling) > 0;
    if (operation === 'wa.business.order-status@1') {
      let json: Record<string, Value>;
      try {
        json = object(JSON.parse(String(p.json)));
      } catch {
        return null;
      }
      const order = object(json.order),
        payment = object(json.payment);
      const status =
        typeof order.status === 'string' && orders.has(order.status) ? order.status : absent;
      const paymentStatus =
        typeof payment.status === 'string' && payments.has(payment.status)
          ? payment.status
          : absent;
      if (none(json.reference_id) || (isAbsent(status) && isAbsent(paymentStatus))) return null;
      return {
        refId: json.reference_id!,
        status,
        paymentStatus,
        orderCreatorSurface: order.order_creator_surface === 'biz_inbox' ? 'biz_inbox' : absent,
      };
    }
    if (operation === 'wa.business.payment-info@1') {
      let json: Record<string, Value>;
      try {
        json = object(JSON.parse(String(p.json)));
      } catch {
        return null;
      }
      if (none(json.reference_id) || (none(json.payment_method) && none(json.payment_status)))
        return null;
      return {
        refId: json.reference_id!,
        paymentMethod: json.payment_method ?? absent,
        paymentStatus: json.payment_status ?? absent,
      };
    }
    if (operation === 'wa.business.tracking@1') {
      const order = object(p.order);
      return (
        !none(order.tracking) &&
        !new Set(['canceled', 'refunded', 'failed']).has(String(order.status))
      );
    }
    if (operation === 'wa.broadcast.secret@1') {
      const proto = structuredClone(object(p.proto));
      const result: Record<string, Value> = structuredClone(proto);
      if (!none(proto.conversation)) {
        delete result.conversation;
        result.extendedTextMessage = {
          text: proto.conversation!,
          contextInfo: { ephemeralSharedSecret: p.secret! },
        };
        return { result: { proto: result, injected: true }, inputUnchanged: true };
      }
      const priority = [
        'extendedTextMessage',
        'imageMessage',
        'videoMessage',
        'documentMessage',
        'audioMessage',
        'stickerMessage',
        'interactiveMessage',
        'productMessage',
      ];
      const selected = priority.find((key) => !none(proto[key]));
      if (!selected) return { result: { proto, injected: false }, inputUnchanged: true };
      const content = object(proto[selected]),
        context = object(content.contextInfo);
      result[selected] = {
        ...content,
        contextInfo: { ...context, ephemeralSharedSecret: p.secret! },
      };
      return { result: { proto: result, injected: true }, inputUnchanged: true };
    }
    if (operation === 'wa.status.normalize-id@1') {
      const text = String(p.id),
        parts = text.split('__part__');
      return parts[0] ? parts[0] : text;
    }
    if (operation === 'wa.status.mention-parse@1') {
      const mention = object(object(p.messageProtobuf).statusMentionMessage);
      if (none(mention.message)) return absent;
      const base = object(p.baseMessage);
      if (!enabled)
        return {
          msgData: {
            ...base,
            type: 'unknown',
            kind: 'unknown',
            futureproofType: 'protocol',
            futureproofSubtype: 'status_mention_message',
          },
          contextInfo: null,
        };
      const id = object(object(object(mention.message).protocolMessage).key).id;
      const normalized =
        typeof id === 'string' && id.indexOf('__part__') > 0
          ? id.split('__part__')[0]!
          : (id ?? absent);
      return {
        msgData: { ...base, type: 'protocol', kind: 'protocol', subtype: 'status_mention_message' },
        contextInfo: {
          stanzaId: normalized,
          mentionedJid: [],
          groupMentions: [],
          statusAttributions: [],
          experienceIds: [],
          sourceExperienceIds: [],
        },
      };
    }
    if (operation === 'library.baileys.product-node@1') {
      const product = object(p.product),
        attrs: Record<string, Value> = {},
        content: Value[] = [];
      const leaf = (tag: string, value: Value) => ({
        tag,
        attrs: {},
        content: bytes(new TextEncoder().encode(String(value))),
      });
      if (!isAbsent(p.productId)) content.push(leaf('id', p.productId!));
      for (const [key, tag] of [
        ['name', 'name'],
        ['description', 'description'],
        ['retailerId', 'retailer_id'],
      ])
        if (!isAbsent(product[key!])) content.push(leaf(tag!, product[key!]!));
      const images = Array.isArray(product.images) ? product.images : [];
      if (images.length)
        content.push({
          tag: 'media',
          attrs: {},
          content: images.map((img) => ({
            tag: 'image',
            attrs: {},
            content: [leaf('url', object(img).url!)],
          })),
        });
      for (const key of ['price', 'currency'])
        if (!isAbsent(product[key])) content.push(leaf(key, product[key]!));
      if (Object.hasOwn(product, 'originCountryCode')) {
        if (isAbsent(product.originCountryCode))
          attrs.compliance_category = 'COUNTRY_ORIGIN_EXEMPT';
        else
          content.push({
            tag: 'compliance_info',
            attrs: {},
            content: [leaf('country_code_origin', product.originCountryCode!)],
          });
      }
      if (!isAbsent(product.isHidden)) attrs.is_hidden = String(product.isHidden);
      return { tag: 'product', attrs, content };
    }
    if (operation === 'library.baileys.order-node@1') {
      const children = (node: Value | undefined): Record<string, Value>[] =>
        (Array.isArray(object(node).content) ? (object(node).content as Value[]) : []).map(object);
      const child = (node: Value | undefined, tag: string) =>
        children(node).find((n) => n.tag === tag);
      const text = (node: Value | undefined, tag: string) =>
        new TextDecoder().decode(readBytes(child(node, tag)?.content));
      const order = child(p.node, 'order')!,
        price = child(order, 'price')!;
      const products = children(order)
        .filter((n) => n.tag === 'product')
        .map((n) => ({
          id: text(n, 'id'),
          name: text(n, 'name'),
          imageUrl: text(child(n, 'image')!, 'url'),
          price: Number(text(n, 'price')),
          currency: text(n, 'currency'),
          quantity: Number(text(n, 'quantity')),
        }));
      return {
        products,
        price: { total: Number(text(price, 'total')), currency: text(price, 'currency') },
      };
    }
    throw Error('control-unbound-operation');
  };
}
