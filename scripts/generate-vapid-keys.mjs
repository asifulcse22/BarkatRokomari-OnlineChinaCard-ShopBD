import { webcrypto } from 'node:crypto';

const pair = await webcrypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' },
  true,
  ['sign', 'verify']
);
const publicKey = Buffer.from(await webcrypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const privateJwk = await webcrypto.subtle.exportKey('jwk', pair.privateKey);

console.log('WEB_PUSH_VAPID_PUBLIC_KEY=' + publicKey);
console.log('WEB_PUSH_VAPID_PRIVATE_KEY=' + privateJwk.d);
console.log('WEB_PUSH_VAPID_SUBJECT=mailto:YOUR-ADMIN-EMAIL');
console.log('\nKeep the private key secret. Configure it only in local .env and deployment secrets.');
