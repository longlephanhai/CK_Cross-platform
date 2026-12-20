import { Href, usePathname, useRouter } from 'expo-router';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { aiOpsApi } from '@/services/api/ai-ops.api';
import { extractApiErrorMessage } from '@/services/api/client';
import type {
  AdminAgentChatMessage,
  AdminAgentHistoryItem,
  AdminAgentSelectedEntity,
  AdminAgentUiAction,
  AdminAgentUiContext,
} from '@/types/ai-ops.types';

const ALLOWED_ADMIN_ROUTES = new Set<string>([
  '/admin',
  '/admin/categories',
  '/admin/products',
  '/admin/inventory',
  '/admin/orders',
  '/admin/invoices',
  '/admin/ai-ops',
  '/admin/users',
]);

export type AdminUiActionHandler = (action: AdminAgentUiAction) => void | Promise<void>;

interface AdminAgentContextValue {
  isOpen: boolean;
  openAgent: () => void;
  closeAgent: () => void;
  toggleAgent: () => void;
  messages: AdminAgentChatMessage[];
  sending: boolean;
  uiContext: AdminAgentUiContext;
  setScreenState: (
    route: string,
    state: {
      activeFilters?: Record<string, unknown>;
      selectedEntity?: AdminAgentSelectedEntity;
    },
  ) => void;
  registerUiActionHandler: (route: string, handler: AdminUiActionHandler) => () => void;
  sendMessage: (rawText?: string) => Promise<void>;
  clearMessages: () => void;
}

const AdminAgentContext = createContext<AdminAgentContextValue | null>(null);

export function AdminAgentProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AdminAgentChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [screenState, setScreenStateMap] = useState<{
    route?: string;
    activeFilters?: Record<string, unknown>;
    selectedEntity?: AdminAgentSelectedEntity;
  }>({});

  const handlersRef = useRef<Map<string, AdminUiActionHandler>>(new Map());
  const pendingScreenActionsRef = useRef<Map<string, AdminAgentUiAction[]>>(new Map());

  const uiContext = useMemo<AdminAgentUiContext>(() => {
    const matched = screenState.route === pathname;
    return {
      currentRoute: pathname,
      ...(matched && screenState.activeFilters ? { activeFilters: screenState.activeFilters } : {}),
      ...(matched && screenState.selectedEntity
        ? { selectedEntity: screenState.selectedEntity }
        : {}),
    };
  }, [pathname, screenState]);

  const setScreenState = useCallback(
    (
      route: string,
      state: {
        activeFilters?: Record<string, unknown>;
        selectedEntity?: AdminAgentSelectedEntity;
      },
    ) => {
      setScreenStateMap({
        route,
        activeFilters: state.activeFilters,
        selectedEntity: state.selectedEntity,
      });
    },
    [],
  );

  const registerUiActionHandler = useCallback(
    (route: string, handler: AdminUiActionHandler) => {
      handlersRef.current.set(route, handler);
      const queued = pendingScreenActionsRef.current.get(route);
      if (queued && queued.length > 0) {
        pendingScreenActionsRef.current.delete(route);
        for (const action of queued) {
          void handler(action);
        }
      }
      return () => {
        if (handlersRef.current.get(route) === handler) {
          handlersRef.current.delete(route);
        }
      };
    },
    [],
  );

  // Flush queued actions if the user lands on a route whose handler was already mounted.
  useEffect(() => {
    const queued = pendingScreenActionsRef.current.get(pathname);
    const handler = handlersRef.current.get(pathname);
    if (queued && queued.length > 0 && handler) {
      pendingScreenActionsRef.current.delete(pathname);
      for (const action of queued) {
        void handler(action);
      }
    }
  }, [pathname]);

  const executeUiActions = useCallback(
    (actions: AdminAgentUiAction[]) => {
      if (!actions.length) return;

      let targetRoute = pathname;

      for (const action of actions) {
        if (action.type === 'NAVIGATE' && action.route && ALLOWED_ADMIN_ROUTES.has(action.route)) {
          targetRoute = action.route;
          if (action.route !== pathname) {
            router.push(action.route as Href);
          }
          continue;
        }

        const routeForAction = action.route && ALLOWED_ADMIN_ROUTES.has(action.route)
          ? action.route
          : targetRoute;
        const handler = handlersRef.current.get(routeForAction);
        if (handler && routeForAction === pathname) {
          void handler(action);
        } else {
          const existing = pendingScreenActionsRef.current.get(routeForAction) ?? [];
          pendingScreenActionsRef.current.set(routeForAction, [...existing, action]);
        }
      }
    },
    [pathname, router],
  );

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? '').trim();
      if (!text || sending) return;

      const history: AdminAgentHistoryItem[] = messages
        .filter((item) => !item.isError)
        .slice(-10)
        .map((item) => ({
          role: item.role,
          content: item.content,
        }));

      const userMessage: AdminAgentChatMessage = {
        id: `admin-user-${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setSending(true);

      try {
        const result = await aiOpsApi.chat(text, history, uiContext);
        if (Array.isArray(result.uiActions) && result.uiActions.length > 0) {
          executeUiActions(result.uiActions);
        }

        const assistantMessage: AdminAgentChatMessage = {
          id: `admin-assistant-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          createdAt: new Date().toISOString(),
          toolsUsed: result.toolsUsed ?? [],
          uiActions: result.uiActions ?? [],
          pendingAction: result.pendingAction,
          modelUsed: result.modelUsed,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `admin-err-${Date.now()}`,
            role: 'assistant',
            content: extractApiErrorMessage(error),
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [executeUiActions, messages, sending, uiContext],
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const openAgent = useCallback(() => setIsOpen(true), []);
  const closeAgent = useCallback(() => setIsOpen(false), []);
  const toggleAgent = useCallback(() => setIsOpen((prev) => !prev), []);

  const value = useMemo<AdminAgentContextValue>(
    () => ({
      isOpen,
      openAgent,
      closeAgent,
      toggleAgent,
      messages,
      sending,
      uiContext,
      setScreenState,
      registerUiActionHandler,
      sendMessage,
      clearMessages,
    }),
    [
      clearMessages,
      closeAgent,
      isOpen,
      messages,
      openAgent,
      registerUiActionHandler,
      sendMessage,
      sending,
      setScreenState,
      toggleAgent,
      uiContext,
    ],
  );

  return <AdminAgentContext.Provider value={value}>{children}</AdminAgentContext.Provider>;
}

export function useAdminAgent(): AdminAgentContextValue {
  const ctx = useContext(AdminAgentContext);
  if (!ctx) {
    throw new Error('useAdminAgent must be used inside AdminAgentProvider');
  }
  return ctx;
}
