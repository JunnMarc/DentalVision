const appointmentStatuses = {
  0: 'Scheduled', 1: 'Completed', 2: 'Cancelled', 3: 'No Show', 4: 'Pending Confirmation',
  Requested: 'Pending Confirmation'
};
const paymentStatuses = { 0: 'Unpaid', 1: 'Partially Paid', 2: 'Paid', PartiallyPaid: 'Partially Paid' };

const tones = {
  Active: 'green', Approved: 'green', Completed: 'green', Confirmed: 'green', Scheduled: 'green',
  Paid: 'green', 'Intake Complete': 'green', 'Profile Complete': 'green', Succeeded: 'green',
  Pending: 'amber', Processing: 'amber', Unpaid: 'amber', 'Partially Paid': 'amber',
  'Pending Confirmation': 'amber', 'Intake Pending': 'amber', 'Intake Incomplete': 'amber',
  Cancelled: 'red', Failed: 'red', Overdue: 'red', Rejected: 'red',
  'In Progress': 'blue', Analyzed: 'blue',
  Inactive: 'gray', Expired: 'gray', 'No Show': 'gray'
};

export default function StatusBadge({ type, status, isIntakeCompleted, isProfileCompleted }) {
  let label = status;
  if (type === 'appointment') label = appointmentStatuses[status] ?? status;
  if (type === 'payment') label = paymentStatuses[status] ?? status;
  if (type === 'intake') label = isIntakeCompleted ? 'Intake Complete' : 'Intake Pending';
  if (type === 'profile') label = isProfileCompleted ? 'Profile Complete' : 'Intake Incomplete';
  return <span className={'status-text status-' + (tones[label] || 'gray')}>{label || 'Unknown'}</span>;
}
