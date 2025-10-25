import { JSDOM } from 'jsdom';
import DOMPurify from 'dompurify';
// Jaha sa bhi user ka input aata hai aur ham usa database me store karte hain,
// Before storing user input in the database, we need to sanitize it to prevent XSS attacks.
// DOMPurify is a library that helps sanitize HTML input to prevent XSS attacks.
const window = new JSDOM('').window;
const purify = DOMPurify(window);

export function cleanData(input) {
  return purify.sanitize(input);    
}
