// The designed emails MCU Easter Eggs sends (Doug, 2026-12-27). letter.js is the shared file from dugwdn/wdn-website
// tools/site-standard/email/; never edit the copy. It escapes every word, so nothing a member types can add HTML.
import { letter } from './letter.js';

export const MCU = {
  name: 'MCU Easter Eggs', site: 'mcueastereggs.com',
  band: '#d7261e', bandText: '#ffffff', line: '#111111', button: '#ffd60a', buttonText: '#111111', radius: 4, border: '#111111',
  soft: '#f4f4f5', link: '#b51c15', page: '#e6e6e8', headFont: "Bangers,Impact,'Arial Narrow',Arial,sans-serif", headWeight: 700, font: "Barlow,'Segoe UI',Helvetica,Arial,sans-serif",
};

/** Replies land in a mailbox someone reads: this site's own domain cannot receive mail. */
export const REPLY_TO = 'hello@webdesignnerd.com';

/** Someone answered a member's post. `first` = the first email this person gets from us, so it asks for a short reply. `where` opens the reply, `off` the switch for these emails. */
export function replyLetter({ name, text, where, off, first = false }) {
  return letter(MCU, {
    title: `${name} replied to you`, lines: [`Here is what ${name} wrote back to your post:`],
    quoteFirst: true, quote: text, buttons: [{ label: 'Read and answer', href: where }], favor: first,
    foot: 'You turned on emails for replies.', footLink: { label: 'Turn them off', href: off },
  });
}
