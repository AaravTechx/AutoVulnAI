import { TOTP, NobleCryptoPlugin, ScureBase32Plugin } from 'otplib';
const totp = new TOTP({
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin(),
});
try {
  const secret = 'invalid-secret-not-base32!';
  const result = await totp.verify('123456', { secret });
  console.log('Result:', result);
} catch (err) {
  console.error('Caught error:', err);
}
