import defaultMiranteTenant from "../../tenants/mirante-usa.json";
import type { Env, TenantConfig } from "../types";

const BUNDLED_TENANTS: Record<string, TenantConfig> = {
  "mirante-usa": defaultMiranteTenant as TenantConfig,
};

export async function loadTenantConfig(
  tenantId: string,
  env: Env
): Promise<TenantConfig | null> {
  const cleanId = tenantId.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(cleanId)) {
    return null;
  }

  if (env.TENANT_CONFIG_KV) {
    try {
      const fromKv = await env.TENANT_CONFIG_KV.get<TenantConfig>(
        `tenant:${cleanId}`,
        { type: "json", cacheTtl: 300 }
      );
      if (fromKv && fromKv.active) {
        return fromKv;
      }
    } catch (err) {
      console.warn(`[tenant] KV lookup failed for ${cleanId}:`, err);
    }
  }

  const bundled = BUNDLED_TENANTS[cleanId];
  return bundled && bundled.active ? bundled : null;
}

export function sanitizePublicTenantConfig(tenant: TenantConfig) {
  return {
    tenant_id: tenant.tenant_id,
    ui: tenant.ui,
    fallback_contact: tenant.agent.fallback_contact ?? null,
    quotas: {
      max_messages_per_session: tenant.quotas.max_messages_per_session,
    },
  };
}
