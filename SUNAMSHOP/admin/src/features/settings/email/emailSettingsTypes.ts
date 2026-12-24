export interface EmailSettingsData {
  is_enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_encryption: 'ssl' | 'tls' | 'none';
  smtp_user: string;
  has_password: boolean;
  password_masked: string;
  from_name: string;
  from_email: string;
  portal_url: string;
}

export interface EmailLogRow {
  id: number;
  recipient_email: string;
  subject: string;
  event_type: string;
  status: 'sent' | 'failed' | 'skipped';
  error_message: string | null;
  created_at: string;
}
