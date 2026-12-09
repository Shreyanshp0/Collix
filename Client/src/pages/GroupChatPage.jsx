import { Activity, FileText, Menu, PanelRight, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import aiApi from '../api/ai.api.js';
import groupsApi from '../api/groups.api.js';
import useAuth from '../hooks/useAuth.jsx';
import useMessages from '../hooks/useMessages.jsx';
import useSocket from '../hooks/useSocket.jsx';
import useDocuments from '../hooks/useDocuments.js';
import AskAIBox from '../components/ai/AskAIBox.jsx';
import MessageList from '../components/chat/MessageList.jsx';
import TypingIndicator from '../components/chat/TypingIndicator.jsx';
import DocumentList from '../components/documents/DocumentList.jsx';
import DocumentUpload from '../components/documents/DocumentUpload.jsx';
import AddMemberForm from '../components/groups/AddMemberForm.jsx';
import GroupDetailsPanel from '../components/groups/GroupDetailsPanel.jsx';
import WorkspaceContextPanel from '../components/groups/WorkspaceContextPanel.jsx';
import Modal from '../components/shared/Modal.jsx';

function GroupChatPage() {
  const { groupId } = useParams();
  const { user: currentUser } = useAuth();
  const { socket, isConnected } = useSocket();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const safetyTimeoutRef = useRef(null);

  const [aiLoading, setAiLoading] = useState(false);

  const [isDocumentsModalOpen, setIsDocumentsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const [contextOpen, setContextOpen] = useState(() => window.matchMedia('(min-width: 1280px)').matches);
  const [contextTab, setContextTab] = useState('assistant');
  const [isWorkspaceNavOpen, setIsWorkspaceNavOpen] = useState(false);

  const {
    documents,
    loading: documentsLoading,
    error: documentsError,
    uploadProgressMap,
    ariaAnnouncement,
    uploadDocuments,
    deleteDocument,
    refetchDocuments,
  } = useDocuments(groupId);

  const handleAskAi = async (questionText) => {
    if (!groupId || !questionText) return;
    setAiLoading(true);

    try {
      const data = await aiApi.ask({ groupId, question: questionText });
      if (data?.message) {
        appendMessage(data.message);
      }
    } catch (err) {
      console.error('AI Q&A Error:', err);
      const code = err.response?.data?.error?.code || err.code;
      const status = err.response?.status;
      if (err.response?.data?.code === 'CAPABILITY_DENIED') {
        const errorData = err.response.data;
        appendMessage({
          _id: `denied_${Date.now()}`,
          id: `denied_${Date.now()}`,
          type: 'capability_denied',
          code: 'CAPABILITY_DENIED',
          createdAt: new Date().toISOString(),
          capabilityDeniedData: errorData,
        });
      } else if (code === 'PROMPT_TOO_LARGE' || status === 413) {
        toast.error(
          "The AI request exceeded the model's context limit. If the issue persists, try asking a more specific question or reducing attached document context."
        );
      } else {
        const message = err.response?.data?.message || err.message || 'Failed to process AI question';
        toast.error(message);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const {
    messages,
    loading: messagesLoading,
    loadingMore,
    error: messagesError,
    hasNextPage,
    loadMore,
    appendMessage,
    updateMessage,
    retry: retryMessages,
  } = useMessages(groupId);

  // Clear typing users on room change or disconnect
  useEffect(() => {
    setTypingUsers([]);
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
  }, [groupId, isConnected]);

  // Group room join/leave socket lifecycle and real-time message subscription
  useEffect(() => {
    if (!socket || !groupId || !isConnected) return;

    socket.emit('group:join', { groupId });

    const handleNewMessage = (payload) => {
      if (!payload) return;
      if (payload.groupId && payload.groupId !== groupId) return;
      appendMessage(payload);
    };

    socket.off('new-message', handleNewMessage);
    socket.on('new-message', handleNewMessage);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.emit('group:leave', { groupId });
    };
  }, [socket, groupId, isConnected, appendMessage]);

  // Ephemeral Real-time User Presence Subscription
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handlePresenceUpdate = (payload) => {
      if (!payload) return;
      const targetUserId = payload.user?.id || payload.user?._id || payload.userId;
      if (!targetUserId) return;

      setMembers((currentMembers) => {
        const isMember = currentMembers.some(
          (m) => (m.user?.id || m.user?._id || m.id || m._id) === targetUserId,
        );

        if (!isMember && payload.user) {
          return [
            ...currentMembers,
            {
              id: targetUserId,
              role: 'MEMBER',
              status: payload.status || 'online',
              user: payload.user,
            },
          ];
        }

        return currentMembers.map((m) => {
          const memberUserId = m.user?.id || m.user?._id || m.id || m._id;
          if (memberUserId === targetUserId) {
            const newStatus = payload.status || 'online';
            return {
              ...m,
              status: newStatus,
              user: m.user ? { ...m.user, status: newStatus } : { id: targetUserId, status: newStatus },
            };
          }
          return m;
        });
      });
    };

    socket.off('presence:update', handlePresenceUpdate);
    socket.on('presence:update', handlePresenceUpdate);

    return () => {
      socket.off('presence:update', handlePresenceUpdate);
    };
  }, [socket, isConnected]);

  // Ephemeral Real-time Typing Indicator Subscription
  useEffect(() => {
    if (!socket || !isConnected || !groupId) return;

    const handleTyping = (payload) => {
      if (!payload) return;
      if (payload.groupId && payload.groupId !== groupId) return;

      const rawUsers = payload.users || [];
      const currentUserId = currentUser?.id || currentUser?._id;

      const activeTypers = rawUsers.filter(
        (u) => (u.id || u._id) !== currentUserId,
      );

      setTypingUsers(activeTypers);

      if (safetyTimeoutRef.current) {
        clearTimeout(safetyTimeoutRef.current);
      }
      if (activeTypers.length > 0) {
        safetyTimeoutRef.current = setTimeout(() => {
          setTypingUsers([]);
        }, 4000);
      }
    };

    socket.off('typing', handleTyping);
    socket.on('typing', handleTyping);

    return () => {
      socket.off('typing', handleTyping);
      if (safetyTimeoutRef.current) {
        clearTimeout(safetyTimeoutRef.current);
      }
    };
  }, [socket, isConnected, groupId, currentUser]);

  // Real-time Read Receipt Subscription
  useEffect(() => {
    if (!socket || !isConnected || !groupId) return;

    const handleMessageRead = (payload) => {
      if (!payload) return;
      if (payload.groupId && payload.groupId !== groupId) return;

      const { messageId, readBy } = payload;
      if (!messageId || !Array.isArray(readBy)) return;

      const targetMsg = messages.find((m) => m.id === messageId);
      const existingReadBy = targetMsg?.meta?.readBy || [];

      const mergedReadBy = [...existingReadBy];
      readBy.forEach((userObj) => {
        const uId = userObj.id || userObj._id;
        if (uId && !mergedReadBy.some((r) => (r.id || r._id) === uId)) {
          mergedReadBy.push(userObj);
        }
      });

      updateMessage({
        id: messageId,
        meta: {
          ...(targetMsg?.meta || {}),
          readBy: mergedReadBy,
        },
      });
    };

    socket.off('message:read', handleMessageRead);
    socket.on('message:read', handleMessageRead);

    return () => {
      socket.off('message:read', handleMessageRead);
    };
  }, [socket, isConnected, groupId, messages, updateMessage]);

  const fetchGroupDetails = useCallback(async () => {
    if (!groupId) return;
    try {
      setLoading(true);
      const data = await groupsApi.getById(groupId);
      const groupData = data.group || data;
      const membersData = data.members || groupData.members || [];
      setGroup(groupData);
      setMembers(membersData);
    } catch (error) {
      console.error('Failed to fetch group details:', error);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchGroupDetails();
  }, [fetchGroupDetails]);

  const gridColsClass = contextOpen
    ? (detailsCollapsed ? 'xl:grid-cols-[64px_minmax(0,1fr)_300px]' : 'xl:grid-cols-[minmax(230px,260px)_minmax(0,1fr)_300px]')
    : (detailsCollapsed ? 'xl:grid-cols-[64px_minmax(0,1fr)]' : 'xl:grid-cols-[minmax(230px,260px)_minmax(0,1fr)]');

  const groupDisplayName = group?.name || groupId?.replace(/-/g, ' ') || 'Group Chat';

  return (
    <div className="relative h-[calc(100vh-104px)] min-h-[540px] overflow-hidden">
      <div className={`grid h-full grid-cols-1 gap-3 overflow-hidden ${gridColsClass}`}>
        {detailsCollapsed ? (
          <aside className="hidden xl:flex min-h-0 w-16 flex-col items-center gap-3 px-1 py-3">
            <button
              type="button"
              onClick={() => setDetailsCollapsed(false)}
              className="flex h-12 w-12 items-center justify-center rounded-sm border-2 border-border bg-background font-black uppercase text-primaryText"
              aria-label="Open sidebar"
            >
              {groupDisplayName.charAt(0)}
            </button>
            <button type="button" onClick={() => setIsDocumentsModalOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-primaryText" aria-label="Open shared documents">
              <FileText className="h-4 w-4" strokeWidth={2.25} />
            </button>
            <button type="button" onClick={() => { setContextTab('members'); setContextOpen(true); }} className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-primaryText" aria-label="Open workspace members">
              <Users className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </aside>
        ) : (
          <aside className="hidden xl:flex min-h-0 min-w-0 flex-col">
            <GroupDetailsPanel
              activeGroupId={groupId}
              group={group}
              onCollapse={() => setDetailsCollapsed(true)}
              loading={loading}
              documents={documents}
              members={members}
              onOpenDocuments={() => setIsDocumentsModalOpen(true)}
              onShowAssistant={() => { setContextTab('assistant'); setContextOpen(true); }}
              onShowMembers={() => { setContextTab('members'); setContextOpen(true); }}
            />
          </aside>
        )}

        <main className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <section id="conversation" className="dashboard-shell flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex min-h-[58px] flex-wrap items-center gap-3 border-b border-border px-3 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="section-label">WORKSPACE CONVERSATION</p>
                <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-primaryText">{loading ? 'Loading workspace…' : groupDisplayName}</h1>
              </div>
              <div className="hidden items-center gap-2 text-xs text-secondaryText sm:flex">
                <Activity className={`h-3.5 w-3.5 ${isConnected ? 'text-presenceGreen' : 'text-secondaryText'}`} aria-hidden="true" />
                <span>{isConnected ? 'Connected' : 'Reconnecting'}</span>
              </div>
              <button type="button" onClick={() => setIsWorkspaceNavOpen(true)} className="quiet-button border border-border bg-surface xl:hidden" aria-label="Open workspace navigation">
                <Menu className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Workspace</span>
              </button>
              <button type="button" onClick={() => setIsDocumentsModalOpen(true)} className="quiet-button border border-border bg-surface" aria-label="Open shared documents">
                <FileText className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Files</span><span className="text-xs text-secondaryText">{documents.length}</span>
              </button>
              <button type="button" onClick={() => setContextOpen((current) => !current)} className={`quiet-button border border-border ${contextOpen ? 'bg-surface-subtle text-primaryText' : 'bg-surface'}`} aria-expanded={contextOpen} aria-label={contextOpen ? 'Close workspace context panel' : 'Open workspace context panel'}>
                <PanelRight className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Context</span>
              </button>
            </div>

            <MessageList
              messages={messages}
              loading={messagesLoading}
              loadingMore={loadingMore}
              error={messagesError}
              hasNextPage={hasNextPage}
              onLoadMore={loadMore}
              onRetry={retryMessages}
              documents={documents}
              activeGroupKey={groupId}
            />

            {typingUsers.length > 0 && (
              <div className="shrink-0 px-3 pb-1">
                <TypingIndicator users={typingUsers} />
              </div>
            )}

            {aiLoading && (
              <div className="shrink-0 px-3 pb-1">
                <div className="flex items-center gap-2 rounded-sm border border-aiPurple/50 bg-[#12101b] px-3 py-1.5 text-xs text-aiPurple font-bold">
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-aiPurple border-t-transparent" />
                  <span>Collix is reviewing the shared context…</span>
                </div>
              </div>
            )}

            <div className="shrink-0 px-3 pb-2">
              <AskAIBox
                onUploadDocuments={uploadDocuments}
                onOpenDocuments={() => setIsDocumentsModalOpen(true)}
                onAskAi={handleAskAi}
                activeGroupId={groupId}
              />
            </div>
          </section>
        </main>

        <aside className={`${contextOpen ? 'absolute inset-y-2 right-0 z-20 flex w-[min(92vw,340px)] flex-col shadow-xl xl:relative xl:inset-auto xl:z-auto xl:w-auto xl:shadow-none' : 'hidden'} min-h-0 min-w-0`}>
          <WorkspaceContextPanel tab={contextTab} onTabChange={setContextTab} members={members} documents={documents} onAskAi={handleAskAi} aiLoading={aiLoading} />
          {contextTab === 'members' && <div className="mt-2 rounded-lg border border-border bg-surface p-3"><AddMemberForm groupId={groupId} onMemberAdded={fetchGroupDetails} /></div>}
        </aside>
      </div>

      <div className="sr-only" role="status" aria-live="polite">
        {ariaAnnouncement}
      </div>

      {isDocumentsModalOpen && (
        <Modal
          isOpen={isDocumentsModalOpen}
          onClose={() => setIsDocumentsModalOpen(false)}
          size="lg"
          sectionLabel="GROUP DOCUMENTS"
          title="Group Documents"
          subtitle="Upload and view team PDF / DOCX files"
        >
          <div className="space-y-4">
            <DocumentUpload groupId={groupId} onUploadDocuments={uploadDocuments} />
            <DocumentList
              documents={documents}
              loading={documentsLoading}
              error={documentsError}
              uploadProgressMap={uploadProgressMap}
              onDeleteDocument={deleteDocument}
              onRetry={refetchDocuments}
              enableControls
            />
          </div>
        </Modal>
      )}

      {isWorkspaceNavOpen && (
        <Modal isOpen onClose={() => setIsWorkspaceNavOpen(false)} size="md" sectionLabel="WORKSPACE NAVIGATION" title={groupDisplayName}>
          <GroupDetailsPanel
            activeGroupId={groupId}
            group={group}
            loading={loading}
            documents={documents}
            members={members}
            onOpenDocuments={() => { setIsWorkspaceNavOpen(false); setIsDocumentsModalOpen(true); }}
            onShowAssistant={() => { setIsWorkspaceNavOpen(false); setContextTab('assistant'); setContextOpen(true); }}
            onShowMembers={() => { setIsWorkspaceNavOpen(false); setContextTab('members'); setContextOpen(true); }}
          />
        </Modal>
      )}
    </div>
  );
}

export default GroupChatPage;
