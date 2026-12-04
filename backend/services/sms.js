const SMS_API_URL = 'https://api.africastalking.com/version1/messaging';

function isSmsFallbackAllowed() {
  return String(process.env.ALLOW_SMS_FALLBACK || '').trim().toLowerCase() === 'true';
}

function toE164Uganda(phone) {
  const input = String(phone || '').trim();
  const digits = input.replace(/\D/g, '');
  const international = digits.startsWith('256') ? digits : digits.startsWith('0') ? `256${digits.slice(1)}` : '';

  if (!/^256\d{9}$/.test(international)) {
    throw new Error('The recovery phone number is not a valid Ugandan mobile number.');
  }
  return `+${international}`;
}

async function sendSms(to, message) {
  if (!isSmsConfigured()) {
    if (!isSmsFallbackAllowed()) {
      const error = new Error('SMS gateway is not configured. Set AT_USERNAME and AT_API_KEY in backend/.env before enabling password recovery.');
      error.code = 'SMS_NOT_CONFIGURED';
      throw error;
    }

    // Local-only fallback for development; do not treat this as a real SMS send.
    const codeMatch = message.match(/(\d{6})/);
    console.log(`[SMS FALLBACK] To: ${to} | Message: ${message}`);
    if (codeMatch) console.log(`[OTP FALLBACK] Recovery code for ${to}: ${codeMatch[0]}`);
    return { fallback: true, to, message };
  }

  const username = process.env.AT_USERNAME;
  const apiKey = process.env.AT_API_KEY;

  const form = new URLSearchParams({ username, to: toE164Uganda(to), message });
  if (process.env.AT_SENDER_ID) form.set('from', process.env.AT_SENDER_ID);

  const response = await fetch(SMS_API_URL, {
    method: 'POST',
    headers: {
      apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form,
    signal: AbortSignal.timeout(15000),
  });

  let result;
  try {
    result = await response.json();
  } catch (_error) {
    throw new Error(`SMS provider returned HTTP ${response.status}.`);
  }

  const recipients = result.SMSMessageData && result.SMSMessageData.Recipients;
  const acceptedStatusCodes = new Set(['100', '101', '102']);
  if (!response.ok || !Array.isArray(recipients) || recipients.length === 0 || recipients.some((item) => !acceptedStatusCodes.has(String(item.statusCode)))) {
    const reason = recipients && recipients[0] && recipients[0].status
      ? recipients[0].status
      : result.SMSMessageData && result.SMSMessageData.Message
        ? result.SMSMessageData.Message
        : `HTTP ${response.status}`;
    throw new Error(`SMS provider rejected the message: ${reason}`);
  }

  return result;
}

function isSmsConfigured() {
  const username = String(process.env.AT_USERNAME || '').trim();
  const apiKey = String(process.env.AT_API_KEY || '').trim();
  const isPlaceholder = (value) => !value || /^your[_ -]/i.test(value) || /^replace[_ -]/i.test(value);
  return !isPlaceholder(username) && !isPlaceholder(apiKey);
}

module.exports = { sendSms, toE164Uganda, isSmsConfigured };
