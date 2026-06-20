import type { PermissionMode, PermissionResult, PermissionRule } from '@rika-agent/shared';

export interface PermissionState {
  mode: PermissionMode;
  rules: PermissionRule[];
}

export interface PermissionDecision {
  allowed: boolean;
  reason: string;
  mode: PermissionMode;
}
