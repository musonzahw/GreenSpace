import { supabase } from '../supabaseClient';
import axios from 'axios';
import { Buffer } from 'buffer';
import Constants from 'expo-constants';

// Always get Traccar config from Expo config (set from .env)
const extra = Constants.expoConfig?.extra || Constants.manifest?.extra || {};
const TRACCAR_CONFIG = {
  baseUrl: extra.TRACCAR_BASE_URL || 'http://localhost:8082',
  token: extra.TRACCAR_TOKEN || '',
  timeout: 10000, // 10 seconds timeout
};

// Enhanced interfaces
interface ResetCodeData {
  phone_number: string;
  code: string;
  user_id: string | null;
  expires_at: string;
}

interface ServiceResult {
  success: boolean;
  message: string;
  userId?: string;
}

interface SMSRequest {
  phone_number: string;
  message: string;
}

interface TraccarResponse {
  success: boolean;
  message: string;
  data?: any;
  status?: number;
}

export class SMSResetService {
  // Generate a 6-digit random code
  private generateResetCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // Normalize phone number to international format
  private normalizePhoneNumber(phone_number: string): string {
    const digits = phone_number.replace(/\D/g, '');
    
    const prefixes: Record<string, string> = {
      '078': '+26378',
      '077': '+26377',
      '071': '+26371'
    };

    for (const [prefix, replacement] of Object.entries(prefixes)) {
      if (digits.startsWith(prefix)) {
        return replacement + digits.substring(3);
      }
    }

    if (digits.startsWith('263')) {
      return '+' + digits;
    }

    return phone_number.startsWith('+') ? phone_number : `+${phone_number}`;
  }

  // Debug Traccar connection
  private async debugTraccarConnection(): Promise<void> {
    try {
      console.log('Running Traccar connection debug...');
      
      // 1. Check root endpoint
      try {
        const rootResponse = await axios.get(TRACCAR_CONFIG.baseUrl, { timeout: 5000 });
        console.log('Root endpoint response:', {
          status: rootResponse.status,
          data: rootResponse.data
        });
      } catch (error) {
        console.error('Root endpoint check failed:', (error as any).message);
      }

      // 2. Check API discovery
      try {
        const apiResponse = await axios.get(`${TRACCAR_CONFIG.baseUrl}/api`, { timeout: 5000 });
        console.log('API discovery response:', {
          status: apiResponse.status,
          data: apiResponse.data
        });
      } catch (error) {
        console.error('API discovery check failed:', (error as any).message);
      }

      // 3. Check token authentication
      try {
        const authResponse = await axios.get(`${TRACCAR_CONFIG.baseUrl}/api/session`, {
          headers: {
            'Authorization': `Bearer ${TRACCAR_CONFIG.token}`
          },
          timeout: 5000
        });
        console.log('Token authentication response:', {
          status: authResponse.status,
          data: authResponse.data
        });
      } catch (error) {
        console.error('Token authentication failed:', (error as any).message);
      }
    } catch (error) {
      console.error('Debug failed completely:', error);
    }
  }

  // Main SMS sending method
  private async sendTraccarSMS(smsData: SMSRequest): Promise<TraccarResponse> {
    try {
      console.log('Attempting to send SMS to:', smsData.phone_number);
      // Debug: print the loaded token (masked)
      console.log('Loaded Traccar token (masked):', TRACCAR_CONFIG.token ? '***' + TRACCAR_CONFIG.token.slice(-4) : 'undefined');
      // Format the payload according to server's example
      const payload = {
        to: smsData.phone_number,
        message: smsData.message
      };
      // Debug: print the headers that will be sent
      const fetchHeaders = {
        'Content-Type': 'application/json',
        'Authorization': TRACCAR_CONFIG.token
      };
      console.log('Fetch POST headers:', fetchHeaders);
      if (!TRACCAR_CONFIG.token) {
        console.warn('[Traccar SMS] WARNING: No Traccar token set in environment. SMS will fail with 401 Unauthorized.');
      }
      console.log('Sending SMS with payload:', payload);
      try {
        const response = await fetch(TRACCAR_CONFIG.baseUrl, {
          method: 'POST',
          headers: fetchHeaders,
          body: JSON.stringify(payload),
        });
        const text = await response.text();
        let data: any = text;
        try { data = JSON.parse(text); } catch {}
        console.log('Fetch response:', response.status, data);
        if (response.status === 200) {
          return {
            success: true,
            message: 'SMS sent successfully',
            data,
            status: response.status
          };
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } catch (error: any) {
        console.error('Failed to send SMS (fetch). Error details:', error);
        await this.debugTraccarConnection();
        return {
          success: false,
          message: `Failed to send SMS: ${error.message}`,
        };
      }
    } catch (error: any) {
      console.error('SMS sending error:', error);
      return {
        success: false,
        message: error.message || 'Failed to send SMS',
      };
    }
  }

  // Store reset code in database
  private async storeResetCode(data: ResetCodeData): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('password_reset_codes')
        .insert(data);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error storing reset code:', error);
      return false;
    }
  }

  // Clean up expired codes
  private async cleanupExpiredCodes(): Promise<void> {
    try {
      await supabase
        .from('password_reset_codes')
        .delete()
        .lt('expires_at', new Date().toISOString());
    } catch (error) {
      console.error('Error cleaning expired codes:', error);
    }
  }

  // Main password reset flow
  async initiatePasswordReset(phone_number: string): Promise<ServiceResult> {
    try {
      // Debug connection first
      await this.debugTraccarConnection();

      const normalizedPhone = this.normalizePhoneNumber(phone_number);
      if (!normalizedPhone) {
        return { success: false, message: 'Invalid phone number' };
      }

      await this.cleanupExpiredCodes();

      const code = this.generateResetCode();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

      const stored = await this.storeResetCode({
        phone_number: normalizedPhone,
        code,
        user_id: null,
        expires_at: expiresAt.toISOString(),
      });

      if (!stored) {
        return { success: false, message: 'Failed to store reset code' };
      }

      const message = `Your GREENSPACE password reset code is: ${code}. Valid for 30 minutes.`;
      const smsResult = await this.sendTraccarSMS({
        phone_number: normalizedPhone,
        message
      });

      if (!smsResult.success) {
        return { 
          success: false, 
          message: smsResult.message || 'Failed to send SMS' 
        };
      }

      return { success: true, message: 'Reset code sent to your phone' };

    } catch (error) {
      console.error('Password reset initiation error:', error);
      return { 
        success: false, 
        message: 'An error occurred during password reset initiation' 
      };
    }
  }

  // Verify reset code
  async verifyResetCode(phone_number: string, code: string): Promise<ServiceResult> {
    try {
      // Normalize phone number for lookup
      const normalizedPhone = this.normalizePhoneNumber(phone_number);
      // Debug: log normalized phone and code
      console.log('[verifyResetCode] normalizedPhone:', normalizedPhone, 'code:', code);
      // Query for a matching, unexpired code
      const { data, error } = await supabase
        .from('password_reset_codes')
        .select('user_id, expires_at, code, phone_number')
        .eq('phone_number', normalizedPhone)
        .eq('code', code)
        .order('expires_at', { ascending: false })
        .limit(1)
        .single();
      console.log('[verifyResetCode] DB result:', data, error);
      if (error || !data) {
        return { success: false, message: 'Invalid or expired code.' };
      }
      // Check expiry
      if (new Date(data.expires_at) < new Date()) {
        return { success: false, message: 'Code has expired.' };
      }
      // Optionally: delete or invalidate the code here
      return { success: true, message: 'Code verified.', userId: data.user_id };
    } catch (error: any) {
      console.error('[verifyResetCode] Exception:', error);
      return { success: false, message: error.message || 'Verification failed.' };
    }
  }

  async completePasswordReset(
    phoneNumber: string,
    code: string,
    email: string,
    newPassword: string
  ): Promise<ServiceResult> {
    try {
      // Always get FastAPI URL from Expo config (set from .env)
      const extra = Constants.expoConfig?.extra || Constants.manifest?.extra || {};
      const apiUrl = extra.FASTAPI_BASE_URL || 'http://localhost:8000';
      const response = await fetch(apiUrl + '/api/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone_number: this.normalizePhoneNumber(phoneNumber),
          code,
          email,
          new_password: newPassword
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        return { 
          success: false, 
          message: result.detail || 'Failed to reset password. Please try again.' 
        };
      }

      return { 
        success: true, 
        message: 'Password updated successfully.' 
      };
    } catch (error: any) {
      console.error('Password reset error:', error);
      return { 
        success: false, 
        message: error.message || 'Failed to connect to the server. Please check your connection.' 
      };
    }
  }

  async updatePassword(userId: string, newPassword: string): Promise<ServiceResult> {
    // Dummy implementation to satisfy return type
    return { success: false, message: 'Not implemented' };
  }
}

export const smsResetService = new SMSResetService();