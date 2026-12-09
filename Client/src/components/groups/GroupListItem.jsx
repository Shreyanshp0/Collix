import { ArrowUpRight, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
const artworkModules = import.meta.glob('../../assets/workspaces/*.{webp,png,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const artwork = Object.entries(artworkModules)
  .sort(([pathA], [pathB]) => pathA.localeCompare(pathB))
  .map(([, imageUrl]) => imageUrl);

function GroupListItem({ group, meta = {}, artworkIndex = 0 }) {
  const memberCount = Array.isArray(group.members) ? group.members.length : Number(group.memberCount ?? group.members ?? 0);
  const aiReady = meta.aiReady ?? Boolean(group.aiConfiguration?.enabled || group.aiConfiguration);
  const artworkUrl = artwork.length ? artwork[artworkIndex % artwork.length] : undefined;

  return (
    <article>
      <Link
        to={`/groups/${group.id || group._id}`}
        className="group grid grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4 transition-colors hover:bg-surface/70 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:gap-6 sm:py-5"
      >
        {artworkUrl && <img src={artworkUrl} alt="" loading="lazy" className="workspace-art aspect-[4/3] w-[92px] rounded-md sm:w-[120px]" />}
        <div className="min-w-0 py-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-primaryText sm:text-[18px]">{group.name}</h2>
            {meta.unread > 0 && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">{meta.unread} unread</span>}
          </div>
          <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-secondaryText">{group.description || 'A shared space for your team’s work.'}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondaryText">
            {memberCount > 0 && <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" aria-hidden="true" />{memberCount} {memberCount === 1 ? 'member' : 'members'}</span>}
            <span className={`inline-flex items-center gap-1.5 ${aiReady ? 'text-presenceGreen' : ''}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${aiReady ? 'bg-presenceGreen' : 'bg-secondaryText/60'}`} />
              {aiReady ? 'AI ready' : 'Shared workspace'}
            </span>
            {meta.lastActivity && <span className="hidden max-w-[260px] truncate md:inline">{meta.lastActivity}</span>}
          </div>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-full text-secondaryText transition-colors group-hover:bg-surface-subtle group-hover:text-primaryText" aria-hidden="true">
          <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
      </Link>
    </article>
  );
}

export default GroupListItem;
