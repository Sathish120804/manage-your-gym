import { IGym } from '../models/Gym';

export interface BiometricDeviceStatus {
  provider: string;
  configured: boolean;
  message: string;
  supportedModes: string[];
}

export interface BiometricPunchEvent {
  deviceId: string;
  biometricUserId: string;
  timestamp: Date;
}

/**
 * Integration abstraction for future compatible fingerprint / face-recognition
 * attendance terminals (ZKTeco / eSSL / webhook bridge).
 * Does NOT simulate or claim hardware works without a configured bridge/SDK.
 */
export function getBiometricIntegrationStatus(gym: IGym): BiometricDeviceStatus {
  const settings = gym.biometricSettings;
  if (!settings || settings.provider === 'none' || settings.status !== 'configured') {
    return {
      provider: settings?.provider || 'none',
      configured: false,
      message:
        'Biometric hardware integration is not configured. Configure a compatible local bridge or webhook adapter in Gym Settings to enable automated terminal punches.',
      supportedModes: ['qr', 'search_id', 'search_name', 'search_mobile', 'manual'],
    };
  }

  return {
    provider: settings.provider,
    configured: true,
    message: `Biometric bridge (${settings.provider}) is registered. Waiting for signed terminal events.`,
    supportedModes: ['biometric', 'qr', 'search_id', 'search_name', 'search_mobile', 'manual'],
  };
}
