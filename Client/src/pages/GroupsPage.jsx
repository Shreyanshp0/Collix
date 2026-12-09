import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import groupsApi from '../api/groups.api.js';
import GroupList from '../components/groups/GroupList.jsx';
import CreateGroupForm from '../components/groups/CreateGroupForm.jsx';
import Modal from '../components/shared/Modal.jsx';
import BrowseGroupsContent from '../components/groups/BrowseGroupsContent.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyIllustration from '../components/common/EmptyIllustration.jsx';

function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const data = await groupsApi.list();
      const list = Array.isArray(data) ? data : data.groups || [];
      setGroups(list);
    } catch (error) {
      console.error('Failed to load groups:', error);
      toast.error(error.response?.data?.message || 'Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter(
      (g) =>
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.description && g.description.toLowerCase().includes(q)),
    );
  }, [groups, search]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-5 sm:gap-7">
      <header className="flex flex-wrap items-end justify-between gap-5 border-b border-border pb-5 sm:pb-7">
        <div>
          <p className="section-label">YOUR COLLABORATION SPACES</p>
          <h1 className="mt-2 font-serif text-3xl font-medium tracking-[-0.04em] text-primaryText sm:text-[38px]">Your workspaces</h1>
          <div className="mt-2 flex items-center gap-3 text-sm text-secondaryText">
            <span>{groups.length} {groups.length === 1 ? 'workspace' : 'workspaces'}</span>
          </div>
        </div>

        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <label className="relative flex min-h-10 w-full items-center rounded-md border border-border bg-surface px-3 sm:w-64">
            <Search className="h-4 w-4 shrink-0 text-secondaryText" aria-hidden="true" />
            <input
              aria-label="Search your groups"
              placeholder="Find a workspace"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ml-2 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-secondaryText"
            />
          </label>

          <button type="button" className="brutal-button" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create workspace</span>
          </button>

          <button type="button" className="quiet-button border border-border bg-surface" onClick={() => setBrowseOpen(true)}>
            Browse
          </button>
        </div>
      </header>

      <section className="min-h-0 flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto pr-1">
          {loading ? (
            <LoadingSpinner />
          ) : filtered.length > 0 ? (
            <GroupList groups={filtered} />
          ) : (
            <div className="flex min-h-[340px] flex-col items-center justify-center px-5 py-10 text-center">
              <EmptyIllustration kind={search ? 'search' : 'workspace'} />
              <p className="section-label mt-2">{search ? 'NO MATCHES' : 'A PLACE FOR SHARED WORK'}</p>
              <h2 className="mt-2 font-serif text-2xl font-medium tracking-[-0.03em] text-primaryText">
                {search ? 'Nothing found for that search' : 'Your next workspace starts here'}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-secondaryText">
                {search
                  ? 'Try searching with a different keyword.'
                  : 'Bring your team, shared documents and conversations together in one considered space.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" className="brutal-button" onClick={() => setCreateOpen(true)}>
                  Create a workspace <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" className="quiet-button border border-border bg-surface" onClick={() => setBrowseOpen(true)}>
                  Browse public spaces
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        size="md"
        sectionLabel="CREATE GROUP"
        title="Create Group"
        subtitle="Start a New Collaboration Space"
      >
        <CreateGroupForm
          onGroupCreated={() => {
            setCreateOpen(false);
            fetchGroups();
          }}
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>

      <Modal
        isOpen={browseOpen}
        onClose={() => setBrowseOpen(false)}
        size="lg"
        sectionLabel="BROWSE GROUPS"
        title="Browse Groups"
        subtitle="Discover Collaboration Spaces"
      >
        <BrowseGroupsContent
          onGroupJoined={() => {
            setBrowseOpen(false);
            fetchGroups();
          }}
          onClose={() => setBrowseOpen(false)}
        />
      </Modal>
    </div>
  );
}

export default GroupsPage;
