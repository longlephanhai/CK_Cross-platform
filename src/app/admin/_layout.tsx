import { Slot } from 'expo-router';
import React from 'react';

import { AdminShell } from '@/components/admin/admin-shell';
import { AdminAgentProvider } from '@/contexts/admin-agent-context';

export default function AdminLayout() {
  return (
    <AdminAgentProvider>
      <AdminShell>
        <Slot />
      </AdminShell>
    </AdminAgentProvider>
  );
}
