import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { useDashboard } from '../../dashboard/context';
import { api } from '../../dashboard/api';
import { connectRealtime } from '../../dashboard/realtime';
import { Avatar } from '../../dashboard/components';
import { MessageIcon, SearchIcon, UsersIcon, XIcon } from '../../dashboard/icons';
import './whatsapp.css';

type LastMessage = {
  body: string;
  senderName: string;
  createdAt: string;
  mine: boolean;
  read: boolean;
} | null;

type Conversation = {
  id: string;
  kind: 'group' | 'direct';
  title: string;
  subtitle: string;
  initials: string;
  role: string;
  lastMessage: LastMessage;
  unread: number;
};

type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  media: string | null;
  createdAt: string;
  mine: boolean;
  read: boolean;
};

const EMOJIS = ['😊', '😂', '❤️', '👍', '🙏', '🎉', '😍', '🥳', '😢', '🔥', '✨', '👨‍👩‍👧‍👦', '📸', '🎂', '🌼', '💫'];

const SENDER_COLORS = ['#027eb5', '#7f66ff', '#c25c2f', '#e04747', '#8b5e34', '#00897b', '#a03d8a', '#5a6b2f'];

function senderColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash + name.charCodeAt(i)) % SENDER_COLORS.length;
  return SENDER_COLORS[hash];
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function dayKey(value: string) {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(value) === dayKey(today.toISOString())) return 'Today';
  if (dayKey(value) === dayKey(yesterday.toISOString())) return 'Yesterday';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function Ticks({ read }: { read: boolean }) {
  return (
    <svg
      className={`wa-ticks${read ? ' is-read' : ''}`}
      width="17"
      height="12"
      viewBox="0 0 17 12"
      fill="none"
      aria-hidden="true"
    >
      <path d="M1.5 6.2 4.7 9.4 10.9 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m6.4 6.2 3.2 3.2L15.8 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3.4 20.4 22 12 3.4 3.6c-.5-.2-1 .2-1 .7l1.3 6.8L14 12 3.7 12.9l-1.3 6.8c0 .5.5.9 1 .7Z" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.14h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.24 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.78.98-.14.16-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.84-.86 2.05 0 1.2.88 2.37 1 2.53.12.17 1.73 2.64 4.2 3.7.59.25 1.05.4 1.4.52.59.19 1.13.16 1.55.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function WhatsAppPage() {
  const { overview, toast } = useDashboard();
  const locationHref = useRouterState({ select: (state) => state.location.href });
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [activeChat, setActiveChat] = useState('group');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [media, setMedia] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups'>('all');
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [error, setError] = useState('');
  const [typingUsers, setTypingUsers] = useState<{ userId: string; name: string; chat: string }[]>([]);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeChatRef = useRef(activeChat);

  const loadConversations = useCallback(async () => {
    try {
      const payload = await api<{ conversations: Conversation[] }>('/chat/conversations');
      setConversations(payload.conversations);
      setError('');
    } catch (err) {
      if (err instanceof Error && !conversationsLoading) setError(err.message);
    } finally {
      setConversationsLoading(false);
    }
  }, [conversationsLoading]);

  const loadMessages = useCallback(
    async (chat: string, markRead: boolean) => {
      try {
        const payload = await api<{ messages: ChatMessage[] }>(`/chat/messages?chat=${encodeURIComponent(chat)}`);
        setMessages(payload.messages);
        setError('');
        if (markRead && payload.messages.some((message) => !message.mine && !message.read)) {
          await api('/chat/read', { method: 'POST', body: JSON.stringify({ chat }) }).catch(() => {});
          setConversations((current) =>
            current.map((item) => (item.id === chat ? { ...item, unread: 0 } : item)),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load messages');
      } finally {
        setMessagesLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadConversations();
    const timer = window.setInterval(() => void loadConversations(), 5000);
    return () => window.clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    setMessagesLoading(true);
    void loadMessages(activeChat, true);
    const timer = window.setInterval(() => void loadMessages(activeChat, true), 3500);
    return () => window.clearInterval(timer);
  }, [activeChat, loadMessages]);

  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  // Realtime chat: instant messages, typing indicators and online presence over Socket.IO.
  useEffect(() => {
    const socket = connectRealtime();
    if (!socket) return;
    const onMessage = (payload: { chat?: string; message?: ChatMessage & { mine?: boolean } }) => {
      if (!payload?.message || !payload.chat) return;
      if (payload.chat === activeChatRef.current) {
        setMessages((current) => (current.some((item) => item.id === payload.message!.id) ? current : [...current, payload.message as ChatMessage]));
      }
      void loadConversations();
    };
    const onTyping = (payload: { userId?: string; name?: string; chat?: string; typing?: boolean }) => {
      if (!payload?.userId || payload.userId === overview?.me.id) return;
      setTypingUsers((current) => {
        const rest = current.filter((entry) => entry.userId !== payload.userId);
        return payload.typing ? [...rest, { userId: payload.userId!, name: payload.name ?? 'Someone', chat: payload.chat ?? 'group' }] : rest;
      });
    };
    const onPresence = (payload: { members?: { userId: string }[] }) => {
      setOnlineIds((payload.members ?? []).map((member) => member.userId));
    };
    socket.on('chat:message', onMessage);
    socket.on('typing', onTyping);
    socket.on('presence', onPresence);
    return () => {
      socket.off('chat:message', onMessage);
      socket.off('typing', onTyping);
      socket.off('presence', onPresence);
    };
  }, [loadConversations, overview?.me.id]);

  // Broadcast typing while the draft changes (auto-clears after a short pause).
  useEffect(() => {
    const socket = connectRealtime();
    if (!socket || !draft.trim()) return;
    socket.emit('typing', { chat: activeChat, typing: true });
    const timer = window.setTimeout(() => socket.emit('typing', { chat: activeChat, typing: false }), 1800);
    return () => {
      window.clearTimeout(timer);
      socket.emit('typing', { chat: activeChat, typing: false });
    };
  }, [draft, activeChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, activeChat]);

  // Open the right conversation when arriving from a chat notification link.
  useEffect(() => {
    if (!overview) return;
    try {
      const url = new URL(locationHref, window.location.origin);
      const chat = url.searchParams.get('chat');
      if (!chat) return;
      const valid = chat === 'group' || overview.members.some((member) => member.id === chat);
      if (!valid) return;
      setActiveChat(chat);
      if (chat !== 'group') setMobileChatOpen(true);
      setChatSearchOpen(false);
      setMessageSearch('');
    } catch {
      // Ignore malformed links.
    }
  }, [locationHref, overview]);

  const activeConversation = useMemo(
    () =>
      conversations.find((item) => item.id === activeChat) ??
      (activeChat === 'group'
        ? {
            id: 'group',
            kind: 'group' as const,
            title: overview?.family.name ?? 'Family',
            subtitle: `${overview?.members.length ?? 1} members`,
            initials: (overview?.family.name ?? 'Family').slice(0, 2).toUpperCase(),
            role: 'Family group',
            lastMessage: null,
            unread: 0,
          }
        : null),
    [conversations, activeChat, overview],
  );

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return conversations.filter((item) => {
      if (filter === 'unread' && item.unread === 0) return false;
      if (filter === 'groups' && item.kind !== 'group') return false;
      if (!query) return true;
      if (item.title.toLowerCase().includes(query)) return true;
      if (item.lastMessage?.body?.toLowerCase().includes(query)) return true;
      return false;
    });
  }, [conversations, search, filter]);

  const visibleMessages = useMemo(() => {
    const query = messageSearch.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter(
      (message) =>
        message.body.toLowerCase().includes(query) ||
        message.senderName.toLowerCase().includes(query),
    );
  }, [messages, messageSearch]);

  const selectConversation = (id: string) => {
    setActiveChat(id);
    setMobileChatOpen(true);
    setEmojiOpen(false);
    setMedia(null);
    setError('');
    setChatSearchOpen(false);
    setMessageSearch('');
  };

  const addEmoji = (emoji: string) => {
    setDraft((current) => `${current}${emoji}`);
    inputRef.current?.focus();
  };

  const pickMedia = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Only image files can be shared.');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setError('Please choose an image under 4.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMedia(reader.result);
        setError('');
      }
    };
    reader.onerror = () => setError('Could not read that image. Try another one.');
    reader.readAsDataURL(file);
  };

  const sendMessage = async (event?: FormEvent) => {
    event?.preventDefault();
    if (sending) return;
    const body = draft.trim();
    if (!body && !media) return;
    setSending(true);
    setError('');
    try {
      const payload = await api<{ message: ChatMessage }>('/chat/messages', {
        method: 'POST',
        body: JSON.stringify({ chat: activeChat, body, media: media ?? undefined }),
      });
      setMessages((current) => (current.some((item) => item.id === payload.message.id) ? current : [...current, payload.message]));
      setDraft('');
      setMedia(null);
      setEmojiOpen(false);
      connectRealtime()?.emit('typing', { chat: activeChat, typing: false });
      void loadConversations();
      toast('Message sent');
      inputRef.current?.focus();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send your message';
      setError(message);
      toast(message);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  if (!overview) return null;

  return (
    <div className={`wa-page${mobileChatOpen ? ' is-chat-open' : ''}`}>
      <aside className="wa-sidebar">
        <header className="wa-sidebar-head">
          <div className="wa-sidebar-brand">
            <span className="wa-wa-logo">
              <WhatsAppIcon />
            </span>
            <div>
              <strong>WhatsApp</strong>
              <span>Family Chats</span>
            </div>
          </div>
          <Avatar name={overview.me.name} size={40} />
        </header>

        <div className="wa-search-area">
          <label className="wa-search">
            <SearchIcon size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search or start a new chat"
              aria-label="Search chats"
            />
          </label>
          <div className="wa-filters" role="tablist" aria-label="Filter chats">
            {(
              [
                ['all', 'All'],
                ['unread', 'Unread'],
                ['groups', 'Groups'],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                role="tab"
                key={key}
                aria-selected={filter === key}
                className={`wa-filter${filter === key ? ' is-active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="wa-chat-list" role="list">
          {conversationsLoading && !conversations.length ? (
            <div className="wa-list-state">Loading chats...</div>
          ) : filteredConversations.length ? (
            filteredConversations.map((conversation) => {
              const active = conversation.id === activeChat;
              return (
                <button
                  type="button"
                  role="listitem"
                  key={conversation.id}
                  className={`wa-conv${active ? ' is-active' : ''}`}
                  onClick={() => selectConversation(conversation.id)}
                >
                  {conversation.kind === 'group' ? (
                    <span className="wa-avatar wa-avatar-group" aria-hidden="true">
                      <UsersIcon size={20} />
                    </span>
                  ) : (
                    <Avatar name={conversation.title} size={46} />
                  )}
                  <span className="wa-conv-main">
                    <span className="wa-conv-top">
                      <strong>{conversation.title}</strong>
                      <time>{conversation.lastMessage ? formatTime(conversation.lastMessage.createdAt) : ''}</time>
                    </span>
                    <span className="wa-conv-bottom">
                      <span className="wa-conv-preview">
                        {conversation.lastMessage?.mine ? (
                          <span className="wa-preview-ticks">
                            <Ticks read={conversation.lastMessage.read} />
                          </span>
                        ) : null}
                        {conversation.lastMessage
                          ? `${
                              conversation.lastMessage.mine
                                ? ''
                                : conversation.kind === 'group'
                                  ? `${conversation.lastMessage.senderName}: `
                                  : ''
                            }${conversation.lastMessage.body}`
                          : conversation.kind === 'group'
                            ? 'Start a family conversation'
                            : 'Say hello'}
                      </span>
                      {conversation.unread > 0 ? (
                        <span className="wa-unread">{conversation.unread > 99 ? '99+' : conversation.unread}</span>
                      ) : null}
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="wa-list-state">
              <MessageIcon size={22} />
              <strong>No chats found</strong>
              <span>Try another name or message.</span>
            </div>
          )}
        </div>

        <footer className="wa-sidebar-foot">
          <span className="wa-lock-dot" />
          Private to {overview.family.name}
        </footer>
      </aside>

      {activeConversation ? (
        <section className="wa-chat-panel">
          <header className="wa-header">
            <button
              type="button"
              className="wa-back"
              onClick={() => setMobileChatOpen(false)}
              aria-label="Back to chats"
            >
              <BackIcon />
            </button>
            {activeConversation.kind === 'group' ? (
              <span className="wa-avatar wa-avatar-group" aria-hidden="true">
                <UsersIcon size={20} />
              </span>
            ) : (
              <Avatar name={activeConversation.title} size={42} />
            )}
            <div className="wa-header-copy">
              <strong>{activeConversation.title}</strong>
              <span>
                {activeConversation.kind === 'group'
                  ? `${overview.members.length} ${overview.members.length === 1 ? 'member' : 'members'} · private family group`
                  : `${activeConversation.role} · private chat`}
              </span>
            </div>
            <div className="wa-header-actions">
              <button
                type="button"
                className={`wa-header-btn${chatSearchOpen ? ' is-active' : ''}`}
                onClick={() => {
                  setChatSearchOpen((value) => !value);
                  setMessageSearch('');
                }}
                aria-label="Search in chat"
                title="Search in chat"
              >
                <SearchIcon size={18} />
              </button>
            </div>
          </header>

          {chatSearchOpen ? (
            <div className="wa-chat-search">
              <SearchIcon size={16} />
              <input
                type="search"
                autoFocus
                value={messageSearch}
                onChange={(event) => setMessageSearch(event.target.value)}
                placeholder="Search in conversation..."
                aria-label="Search in conversation"
              />
              <button
                type="button"
                onClick={() => {
                  setMessageSearch('');
                  setChatSearchOpen(false);
                }}
                aria-label="Close search"
              >
                <XIcon size={15} />
              </button>
            </div>
          ) : null}

          <div className="wa-messages" role="log" aria-live="polite">
            <div className="wa-e2e-notice">
              <LockIcon />
              <span>
                Messages are private to {overview.family.name}. Only your family members can read them.
              </span>
            </div>
            {messagesLoading && !messages.length ? (
              <div className="wa-messages-empty">Loading messages...</div>
            ) : visibleMessages.length ? (
              visibleMessages.map((message, index) => {
                const previous = visibleMessages[index - 1];
                const showDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
                return (
                  <div key={message.id}>
                    {showDay ? (
                      <div className="wa-day">
                        <span>{formatDay(message.createdAt)}</span>
                      </div>
                    ) : null}
                    <div className={`wa-row${message.mine ? ' is-mine' : ''}`}>
                      {!message.mine && activeChat === 'group' ? (
                        <Avatar name={message.senderName} size={28} />
                      ) : null}
                      <div className={`wa-bubble${message.mine ? ' is-mine' : ''}`}>
                        {!message.mine && activeChat === 'group' ? (
                          <span className="wa-sender" style={{ color: senderColor(message.senderName) }}>
                            {message.senderName}
                          </span>
                        ) : null}
                        {message.media ? (
                          <img className="wa-media" src={message.media} alt="Shared family photo" loading="lazy" />
                        ) : null}
                        {message.body ? <p className="wa-text">{message.body}</p> : null}
                        <span className="wa-meta">
                          {formatTime(message.createdAt)}
                          {message.mine ? <Ticks read={message.read} /> : null}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : messages.length ? (
              <div className="wa-messages-empty">
                <span className="wa-empty-icon">
                  <SearchIcon size={22} />
                </span>
                <strong>No messages found</strong>
                <p>Try a different word or name in your search.</p>
              </div>
            ) : (
              <div className="wa-messages-empty">
                <span className="wa-empty-icon">
                  <MessageIcon size={24} />
                </span>
                <strong>No messages yet</strong>
                <p>
                  Say hello to {activeChat === 'group' ? overview.family.name : activeConversation.title}. Your
                  chat stays private inside your family.
                </p>
              </div>
            )}
            {activeChat === 'group' && onlineIds.length ? (
              <div className="wa-day">
                <span><span className="feat-online-dot" />{onlineIds.length} online now</span>
              </div>
            ) : activeChat !== 'group' && onlineIds.includes(activeChat) ? (
              <div className="wa-day"><span><span className="feat-online-dot" />Online</span></div>
            ) : null}
            {typingUsers.filter((entry) => entry.chat === activeChat).length ? (
              <div className="wa-day">
                <span className="feat-typing">
                  {typingUsers.filter((entry) => entry.chat === activeChat).map((entry) => entry.name.split(' ')[0]).join(', ')} typing…
                </span>
              </div>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          <footer className="wa-composer-wrap">
            {error ? (
              <div className="wa-error" role="alert">
                {error}
              </div>
            ) : null}
            {media ? (
              <div className="wa-media-preview">
                <img src={media} alt="Photo to send" />
                <button type="button" onClick={() => setMedia(null)} aria-label="Remove photo">
                  <XIcon size={15} />
                </button>
              </div>
            ) : null}
            {emojiOpen ? (
              <div className="wa-emoji-panel" role="group" aria-label="Choose an emoji">
                {EMOJIS.map((emoji) => (
                  <button type="button" key={emoji} onClick={() => addEmoji(emoji)}>
                    {emoji}
                  </button>
                ))}
              </div>
            ) : null}
            <form className="wa-composer" onSubmit={(event) => void sendMessage(event)}>
              <div className="wa-input-pill">
                <button
                  type="button"
                  className="wa-tool"
                  onClick={() => setEmojiOpen((value) => !value)}
                  aria-label="Add emoji"
                  title="Emoji"
                >
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9.5" />
                    <path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2" />
                    <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
                    <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </button>
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Type a message"
                  aria-label="Message"
                  maxLength={4000}
                />
                <button
                  type="button"
                  className="wa-tool"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach photo"
                  title="Attach photo"
                >
                  <PaperclipIcon />
                </button>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={pickMedia} />
              <button
                type="submit"
                className="wa-send"
                disabled={sending || (!draft.trim() && !media)}
                aria-label="Send message"
                title="Send"
              >
                <SendIcon />
              </button>
            </form>
          </footer>
        </section>
      ) : (
        <section className="wa-chat-panel wa-no-chat">
          <MessageIcon size={28} />
          <strong>Choose a chat</strong>
          <p>Pick a family member or the family group to start talking.</p>
        </section>
      )}
    </div>
  );
}
