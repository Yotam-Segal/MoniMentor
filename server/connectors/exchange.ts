// Exchange connector (EWS, read-only). For on-prem Exchange in a closed network: reads the inbox
// folder with a single GetFolder SOAP call (Basic auth over the EWS endpoint), to confirm the
// connection and show the mailbox's message counts. An optional CA file covers a self-signed server.
import { AppError } from '@server/core/errors.ts';
import { httpRequest, isTlsError, untrustedCertificateMessage } from '@server/core/trust.ts';

// GetFolder on the well-known "inbox" distinguished folder, as the given mailbox.
function getFolderEnvelope(mailbox: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:t="http://schemas.microsoft.com/exchange/services/2006/types"
  xmlns:m="http://schemas.microsoft.com/exchange/services/2006/messages">
  <soap:Header>
    <t:RequestServerVersion Version="Exchange2013"/>
  </soap:Header>
  <soap:Body>
    <m:GetFolder>
      <m:FolderShape><t:BaseShape>Default</t:BaseShape></m:FolderShape>
      <m:FolderIds>
        <t:DistinguishedFolderId Id="inbox">
          <t:Mailbox><t:EmailAddress>${mailbox}</t:EmailAddress></t:Mailbox>
        </t:DistinguishedFolderId>
      </m:FolderIds>
    </m:GetFolder>
  </soap:Body>
</soap:Envelope>`;
}

const tagValue = (xml: string, tag: string) =>
  xml.match(new RegExp(`<t:${tag}[^>]*>([^<]*)</t:${tag}>`))?.[1] ?? null;

export async function fetchExchange(cfg) {
  const url = cfg.ewsUrl.trim();
  if (!/^https?:\/\//.test(url))
    throw new AppError('כתובת ה-EWS חייבת להתחיל ב-https:// (או http:// ברשת פנימית)');
  const mailbox = cfg.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailbox)) throw new AppError('כתובת תיבת הדואר לא תקינה');
  const authorization = `Basic ${Buffer.from(`${mailbox}:${cfg.password}`).toString('base64')}`;

  const res = await httpRequest(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      Accept: 'text/xml',
      Authorization: authorization,
    },
    body: getFolderEnvelope(mailbox),
    timeoutMs: 30000,
    caCertPath: cfg.caCertPath || null,
  }).catch((err) => {
    if (isTlsError(err)) throw new AppError(untrustedCertificateMessage('Exchange', url));
    throw new AppError('לא ניתן להגיע לשרת ה-EWS', 502, { cause: err });
  });

  if (res.status === 401) throw new AppError('Exchange דחה את ההתחברות – בדקו את המייל והסיסמה');
  if (!res.ok) throw new AppError(`שרת ה-EWS החזיר HTTP ${res.status}`);
  // EWS answers 200 with a per-folder ResponseCode; a non-success one means the request was understood but refused.
  const responseCode = tagValue(res.text, 'ResponseCode');
  if (responseCode && responseCode !== 'NoError') throw new AppError(`Exchange: ${responseCode}`);
  if (!/GetFolderResponse/.test(res.text))
    throw new AppError('התשובה אינה EWS תקין – בדקו את כתובת ה-EWS');

  return {
    mailbox,
    folder: tagValue(res.text, 'DisplayName') ?? 'Inbox',
    total: Number(tagValue(res.text, 'TotalCount') ?? 0),
    unread: Number(tagValue(res.text, 'UnreadCount') ?? 0),
  };
}
