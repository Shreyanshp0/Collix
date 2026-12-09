import { Circle } from 'lucide-react';

const statusClasses = { online: 'text-presenceGreen', away: 'text-warning', offline: 'text-secondaryText' };

function MemberList({ members = [] }) {
  if (!members.length) return <p className="py-3 text-sm text-secondaryText">No members to show yet.</p>;

  return (
    <ul className="w-full divide-y divide-border">
      {members.map((member) => {
        const userObj = member.user || member;
        const name = userObj.name || userObj.username || member.name || 'Member';
        const role = member.role || 'Member';
        const status = (member.status || userObj.status || 'offline').toLowerCase();
        const statusClass = statusClasses[status] || statusClasses.offline;
        return (
          <li key={member.id || userObj.id || name} className="flex items-center gap-3 py-3 first:pt-1">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-xs font-semibold text-primaryText">
              {name.charAt(0).toUpperCase()}
              <Circle className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-current ${statusClass}`} stroke="var(--surface)" strokeWidth={3} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-primaryText">{name}</span>
              <span className="mt-0.5 block text-xs capitalize text-secondaryText">{role.toLowerCase()} · {status}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default MemberList;
