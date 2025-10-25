import { OAuth2Client } from "google-auth-library";

const clientId = process.env.GOOGLE_CLIENT_ID;

const client = new OAuth2Client({
  clientId,
});

export async function verifyIdToken(idToken) {
   // Decode token to inspect aud
  const parts = idToken.split('.');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());

  // console.log('Decoded token aud:', payload.aud);
  // console.log('Expected audience:', clientId);
  const loginTicket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });

  const userData = loginTicket.getPayload();
  return userData;
}
