import { supabase } from '@/integrations/supabase/client';
import { generateAuditHash } from '@/lib/crypto';
import type { Json } from '@/integrations/supabase/types';

interface AuditLogParams {
  action: string;
  resourceType?: string;
  resourceId?: string;
  details?: Json;
}

export function useAuditLog() {
  const logAction = async ({
    action,
    resourceType,
    resourceId,
    details,
  }: AuditLogParams) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Get the last audit log to create hash chain
      const { data: lastLog } = await supabase
        .from('audit_logs')
        .select('current_hash')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const previousHash = lastLog?.current_hash || null;
      const timestamp = new Date().toISOString();
      const currentHash = await generateAuditHash(
        previousHash,
        action,
        timestamp,
        user?.id || null
      );

      await supabase.from('audit_logs').insert([{
        user_id: user?.id || null,
        action,
        resource_type: resourceType || null,
        resource_id: resourceId || null,
        details: details || null,
        previous_hash: previousHash,
        current_hash: currentHash,
        ip_address: null,
        user_agent: navigator.userAgent,
      }]);
    } catch (error) {
      console.error('Failed to log action:', error);
    }
  };

  return { logAction };
}
