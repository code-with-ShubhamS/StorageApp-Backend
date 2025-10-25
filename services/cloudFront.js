import { getSignedUrl } from "@aws-sdk/cloudfront-signer";

// Load your CloudFront private key (PEM format)
const privateKey = process.env.CDN_PRIVATE_KEY;

// Your CloudFront settings
const cloudfrontDomain = process.env.CDN_DOMAIN; // replace with your CF domain
const keyPairId = process.env.CDN_KEY_PAIR_ID; // from CloudFront key group

// Function to generate signed URL
export function generateCloudfrontGetUrl(filePath,isDownload,filename) {
    let contentdisposition = encodeURIComponent(`${isDownload?'attachment':'inline'};filename=${filename}`)
    console.log(contentdisposition)
  const url = `${cloudfrontDomain}/${filePath}?response-content-disposition=${contentdisposition}`;

  const signedUrl = getSignedUrl({
    url,
    keyPairId,
    dateLessThan: new Date(Date.now() + 1000 * 60 * 10), // valid for 10 min
    privateKey,
  });
  return signedUrl;
}
