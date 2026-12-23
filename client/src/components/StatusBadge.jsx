import { APPROVAL_LABELS, STATUS_LABELS } from '../api.js';

export default function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

export function ApprovalBadge({ approvalStatus }) {
  if (!approvalStatus || approvalStatus === 'approved') return null;
  return (
    <span className={`status-badge approval-badge approval-${approvalStatus}`}>
      {APPROVAL_LABELS[approvalStatus] || approvalStatus}
    </span>
  );
}
