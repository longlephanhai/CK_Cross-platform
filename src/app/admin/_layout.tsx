import { Slot } from 'expo-router';
import React from 'react';

import { AdminShell } from '@/components/admin/admin-shell';

export default function AdminLayout() {
  return (
    <AdminShell>
      <Slot />
    </AdminShell>
  );
}
