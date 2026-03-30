import { TOTP, NobleCryptoPlugin, ScureBase32Plugin } from 'otplib';
const totp = new TOTP({
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin(),
});
const secret = totp.generateSecret();
const token = await totp.generate({ secret });
const result = await totp.verify(token, { secret });
console.log('Result type:', typeof result);
console.log('Result:', result);
