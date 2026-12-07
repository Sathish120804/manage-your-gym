import { env } from '../config/env';
import { IGym } from '../models/Gym';

export interface WhatsAppDispatchResult {
  mode: 'api_sent' | 'handoff_only' | 'blocked_consent';
  sent: boolean;
  messageText: string;
  handoffUrl?: string;
  reason?: string;
}

export function renderTemplate(
  template: string,
  variables: Record<string, string>
): string {
  let output = template;
  for (const [key, value] of Object.entries(variables)) {
    output = output.replaceAll(`[${key}]`, value);
  }
  return output;
}

export function buildWhatsAppHandoffUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Provider-based WhatsApp notification service.
 * Only sends via official WhatsApp Business Cloud API when configured;
 * otherwise explicitly returns a handoff URL & copyable text without claiming delivery.
 */
export async function dispatchWhatsAppMessage(params: {
  gym: IGym;
  phone: string;
  text: string;
  hasConsent: boolean;
}): Promise<WhatsAppDispatchResult> {
  const { gym, phone, text, hasConsent } = params;
  if (!hasConsent) {
    return {
      mode: 'blocked_consent',
      sent: false,
      messageText: text,
      reason: 'Member has opted out of WhatsApp communications.',
    };
  }

  const prefs = gym.notificationPreferences;
  const apiUrl = prefs?.whatsappApiUrl || env.WHATSAPP_API_URL;
  const phoneNumberId = prefs?.whatsappPhoneNumberId || env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = env.WHATSAPP_ACCESS_TOKEN;

  if (prefs?.whatsappProviderConfigured && apiUrl && phoneNumberId && accessToken) {
    const digits = phone.replace(/[^\d]/g, '');
    const to = digits.length === 10 ? `91${digits}` : digits;
    const response = await fetch(`${apiUrl.replace(/\/$/, '')}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: text },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        mode: 'handoff_only',
        sent: false,
        messageText: text,
        handoffUrl: buildWhatsAppHandoffUrl(phone, text),
        reason: `WhatsApp API returned ${response.status}: ${errorText.slice(0, 120)}`,
      };
    }

    return {
      mode: 'api_sent',
      sent: true,
      messageText: text,
    };
  }

  return {
    mode: 'handoff_only',
    sent: false,
    messageText: text,
    handoffUrl: buildWhatsAppHandoffUrl(phone, text),
    reason:
      'WhatsApp Business API credentials are not configured. Use the copyable message or WhatsApp Web handoff link.',
  };
}
