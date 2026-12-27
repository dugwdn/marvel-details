// One look for every email our sites send (Doug 2026-12-27: "all customers for all websites should have nice emails").
// Shared file from dugwdn/wdn-website tools/site-standard/email/ (README there). Never edit a site's copy.
//
// letter(brand, mail) -> HTML. Two looks:
//   a customer letter, and "The note" (mail.note = true) for alerts to the owner: the answer comes first in one sentence.
//   Both type the site's name on top and hold no picture, because AOL and other mail apps block pictures (Doug 2026-12-27).
// Tables and inline styles only, because mail apps drop almost everything else. Always send the plain words beside it.
//
// Every word passed in is plain text and is escaped here, so a name or a message can never add HTML. Where bold or a link
// is wanted, pass a list of pieces: ['Hi ', { b: name }, ', or ', { t: 'call', href: 'tel:+13307349750' }].
//
// brand: { name, site, band, bandText, line, button, buttonText, radius, border?, soft, link, pale?,
//          page, headFont?, headWeight?, font }
// mail:  { title, lines, groups, quoteFirst, quote, quoteTitle, code, steps, stepsTitle, after, buttons, small, favor, sign, foot, footLink, preview, note }
//   groups: [{ title, facts: [[label, value]], text, button: { label, href } }]    buttons: [{ label, href }]
//   favor: true asks for a short reply. Only in the first email a person ever gets, and only where a reply reaches a mailbox someone reads.

/** The favor line, word for word. The plain text copy carries the same words. */
export const FAVOR = "Quick favor: would you reply to this email with \"got it\"? It helps us out by showing your email app that we're not spam.";
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (x) => (Array.isArray(x) ? x : [x]).map((p) => (typeof p === 'object' && p ? p.b ?? p.t : p ?? '')).join('');
/** Only web, phone, text and mail addresses may be a link. */
const safe = (href) => (/^(https:\/\/|http:\/\/localhost|tel:|sms:|mailto:)/i.test(String(href)) ? esc(href) : '');
/** Ties the last words together, so no line ends in one lonely word. */
const tie = (html) => html.replace(/ ([^\s<>]{1,12}) ([^\s<>]{1,12})$/, ' $1&nbsp;$2');

export function letter(brand, mail) {
  const note = !!mail.note;
  const F = `font-family:${brand.font || "Inter,'Segoe UI',Helvetica,Arial,sans-serif"}`;
  const ink = '#14181b', quiet = '#4f575d', round = brand.radius ?? 12;
  const rich = (x) => tie((Array.isArray(x) ? x : [x]).map((p) => {
    if (typeof p !== 'object' || !p) return esc(p);
    if (p.b !== undefined) return `<b style="color:${ink}">${esc(p.b)}</b>`;
    const to = safe(p.href);
    return to ? `<a href="${to}" style="color:${brand.link};text-decoration:none;font-weight:700;white-space:nowrap">${esc(p.t)}</a>` : esc(p.t);
  }).join('')).replace(/\n/g, '<br>');
  const para = (x, more = '') => `<p style="margin:0 0 16px;${F};font-size:${note ? 20 : 18}px;line-height:1.5;color:#1d2226;overflow-wrap:break-word;${more}">${rich(x)}</p>`;
  const table = (inner, style = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${style ? ` style="${style}"` : ''}>${inner}</table>`;
  const panel = (inner) => table(`<tr><td bgcolor="${brand.soft}" style="padding:20px 20px 4px;background:${brand.soft};border-radius:14px">${inner}</td></tr>`, 'margin:0 0 16px');
  const heading = (t) => `<p style="margin:0 0 12px;${F};font-size:${note ? 20 : 19}px;line-height:1.3;font-weight:${note ? 800 : 700};color:${ink}">${tie(esc(t))}</p>`;
  const fact = ([k, v], full) => `<td ${full ? 'colspan="2"' : 'width="50%"'} valign="top" style="padding:0 8px 16px 0;${F};line-height:1.35">`
    + `<span style="font-size:${note ? 15 : 17}px;color:${quiet}">${esc(k)}</span><br><span style="font-size:17px;font-weight:${note ? 600 : 700};color:${ink};overflow-wrap:anywhere;word-break:break-word">${rich(v)}</span></td>`;
  const facts = (list) => {
    const rows = [], left = list.filter(([, v]) => plain(v).trim()), long = ([k, v]) => plain(v).length > 18 || k.length > 22 || /\S{14}/.test(plain(v)); // an email or web address never breaks in the middle
    while (left.length) {
      const a = left.shift();
      if (!long(a) && left[0] && !long(left[0])) rows.push(`<tr>${fact(a)}${fact(left.shift())}</tr>`);
      else rows.push(`<tr>${fact(a, true)}</tr>`);
    }
    return rows.length ? table(rows.join('')) : '';
  };
  // The first button is solid; a second one is an outline; one inside a panel is pale.
  const button = (b, kind = 'solid') => {
    const [bg, color, line] = kind === 'solid' ? [brand.button, brand.buttonText, brand.border || brand.button] : kind === 'pale' ? [brand.pale || '#ffffff', brand.link, brand.pale || '#ffffff'] : ['#ffffff', brand.link, brand.link];
    return `<td align="center" bgcolor="${bg}" style="background:${bg};border:2px solid ${line};border-radius:${kind === 'pale' ? Math.min(round, 10) : round}px;mso-padding-alt:14px 10px">`
      + `<a href="${safe(b.href)}" style="display:block;padding:14px 10px;${F};font-size:${kind === 'pale' ? 17 : 18}px;line-height:1.2;font-weight:700;color:${color};text-decoration:none">${esc(b.label)}</a></td>`;
  };
  const buttons = (list) => table(`<tr>${list.map((b, i) => `${i ? '<td width="12" style="font-size:0">&nbsp;</td>' : ''}${button(b, i ? 'line' : 'solid').replace('<td ', `<td width="${Math.floor(98 / list.length)}%" `)}`).join('')}</tr>`, 'margin:6px 0 20px');
  const words = (x) => `<div style="margin:0 0 16px;${F};font-size:18px;line-height:1.5;color:${ink};overflow-wrap:anywhere;word-break:break-word">${rich(x)}</div>`;

  const groups = (mail.groups || []).map((g) => {
    const inner = facts(g.facts || []) + (plain(g.text).trim() ? words(g.text) : '') + (g.button && safe(g.button.href) ? table(`<tr>${button(g.button, 'pale')}</tr>`, 'margin:0 0 16px') : '');
    return inner ? panel((g.title ? heading(g.title) : '') + inner) : '';
  }).join('');
  const quote = plain(mail.quote).trim() ? panel((mail.quoteTitle ? heading(mail.quoteTitle) : '') + words(mail.quote)) : '';
  const code = mail.code ? `<div style="margin:6px 0 22px;padding:20px 8px;text-align:center;background:${brand.soft};border-radius:14px;${F};font-size:40px;line-height:1.2;font-weight:700;letter-spacing:7px;color:${ink}">${esc(mail.code)}</div>` : '';
  const steps = mail.steps?.length ? panel(heading(mail.stepsTitle || 'What happens next') + table(mail.steps.map((s, i) => `<tr><td width="26" valign="top" style="padding:0 0 14px;${F};font-size:18px;line-height:1.45;font-weight:700;color:${brand.link}">${i + 1}</td><td style="padding:0 0 14px;${F};font-size:18px;line-height:1.45;color:#1d2226">${rich(s)}</td></tr>`).join(''))) : '';
  const list = (x) => (Array.isArray(x) && Array.isArray(x[0]) ? x : x === undefined || x === null || x === '' ? [] : [x]); // one line, or a list of lines that are each a list of pieces
  const foot = mail.foot === undefined ? [[{ b: brand.name }, `\n${brand.site}`]] : list(mail.foot);
  const link = mail.footLink && safe(mail.footLink.href) ? `<br><a href="${safe(mail.footLink.href)}" style="color:${brand.link};text-decoration:none;font-weight:700">${esc(mail.footLink.label)}</a>` : '';
  const headFont = !note && brand.headFont ? `font-family:${brand.headFont},Arial,sans-serif` : F;
  const top = `<span style="${headFont};font-size:${note ? 21 : 25}px;line-height:1.3;font-weight:${note ? 800 : brand.headWeight || 700};color:${brand.bandText || '#ffffff'}">${esc(brand.name)}</span>`;
  const favor = mail.favor ? para([{ b: FAVOR.slice(0, 12) }, FAVOR.slice(12)], 'font-size:18px;').replace(/that we're not&nbsp;spam|that we're not spam/, "that&nbsp;we're&nbsp;not&nbsp;spam") : '';   // four words on the last line, never two

  return wrap(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(mail.title)}</title>`
    + `<style>body{margin:0;padding:0}html{-webkit-text-size-adjust:100%;text-size-adjust:100%}@media(min-width:601px){.l-in{padding-left:44px!important;padding-right:44px!important}.l-h{font-size:32px!important}}</style></head>`
    + `<body style="margin:0;padding:0;background:${brand.page}">`
    + `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:${brand.page}">${esc(mail.preview || plain(mail.lines?.[0]))}</div>`
    + table(`<tr><td align="center" bgcolor="${brand.page}" style="background:${brand.page}">`
      + table(`<tr><td class="l-in" bgcolor="${brand.band}" style="padding:18px 22px;background:${brand.band};border-bottom:4px solid ${brand.line}">${top}</td></tr>`
        + `<tr><td class="l-in" bgcolor="#ffffff" style="padding:30px 22px 14px;background:#ffffff;text-align:left">`
        + `<h1 class="l-h" style="margin:0 0 14px;${headFont};font-size:28px;line-height:1.2;font-weight:${note ? 800 : brand.headWeight || 700};color:${ink};overflow-wrap:break-word">${tie(esc(mail.title))}</h1>`
        + (mail.lines || []).map((l) => para(l)).join('') + (mail.lines?.length ? '<div style="height:6px;line-height:6px;font-size:0">&nbsp;</div>' : '')
        + code + (mail.quoteFirst ? quote + groups : groups + quote) + steps
        + list(mail.after).map((l) => para(l, 'font-size:18px;')).join('')
        + (mail.buttons?.length ? buttons(mail.buttons.filter((b) => safe(b.href))) : '')
        + list(mail.small).map((l) => para(l, `font-size:17px;color:${quiet};`)).join('') + favor + list(mail.sign).map((l) => para(l, 'font-size:18px;')).join('')
        + `</td></tr><tr><td class="l-in" bgcolor="#f5f6f6" style="padding:18px 22px 22px;background:#f5f6f6;border-top:1px solid #e1e4e6;text-align:left;${F};font-size:17px;line-height:1.5;color:${quiet}">${foot.map(rich).join('<br>')}${link}</td></tr>`,
      'max-width:600px;margin:0 auto;background:#ffffff')
      + '</td></tr>')
    + '</body></html>');
}
/** Mail servers may cut a line over 998 characters, so the HTML is broken at tags and, in long text, at spaces. */
const wrap = (html) => html.replace(/(?=<(?:table|tr|td|p|div|h1|body|style)[ >])/g, '\n').replace(/([^\n]{500,700}?) /g, '$1\n').trim();
