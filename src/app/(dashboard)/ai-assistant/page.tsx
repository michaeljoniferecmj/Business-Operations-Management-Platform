"use client"

import React, { useState, useRef, useEffect, useCallback, type KeyboardEvent } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  Send,
  Plus,
  Trash2,
  MessageSquare,
  Bot,
  User,
  Sparkles,
  Loader2,
  PanelLeftClose,
  PanelLeft,
  MoreVertical,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { cn } from "@/lib/utils"

// ─── Types ───────────────────────────────────────────────

interface ConversationSummary {
  id: string
  title: string | null
  messageCount: number
  lastMessage: string | null
  lastMessageAt: string
  createdAt: string
  updatedAt: string
}

interface ChatMessage {
  id: string
  role: "USER" | "ASSISTANT"
  content: string
  createdAt: string
}

interface ConversationDetail {
  id: string
  title: string | null
  messages: ChatMessage[]
  createdAt: string
  updatedAt: string
}

interface SendMessageResponse {
  conversationId: string
  conversationTitle: string | null
  isNewConversation: boolean
  userMessage: ChatMessage
  assistantMessage: ChatMessage
}

// ─── Suggestion Chips ────────────────────────────────────

const SUGGESTION_CHIPS = [
  { label: "Employee overview", message: "Give me an overview of all employees" },
  { label: "Attendance today", message: "What does attendance look like today?" },
  { label: "Low stock items", message: "Are there any low stock or out of stock items?" },
  { label: "Payroll status", message: "What is the current payroll status?" },
  { label: "Sales this month", message: "Show me the sales summary for this month" },
  { label: "Pending cash advances", message: "What cash advances are pending?" },
]

// ─── Main Page ───────────────────────────────────────────

export default function AiAssistantPage() {
  const queryClient = useQueryClient()
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState("")
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([])
  const [isSending, setIsSending] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [conversationToDelete, setConversationToDelete] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // ─── Queries ─────────────────────────────────────────

  const { data: conversationsData, isLoading: isLoadingConversations } = useQuery({
    queryKey: ["ai-conversations"],
    queryFn: async () => {
      const res = await fetch("/api/ai-assistant")
      if (!res.ok) throw new Error("Failed to fetch conversations")
      return res.json()
    },
  })

  const conversations: ConversationSummary[] = conversationsData?.data || []

  const { data: conversationDetail, isLoading: isLoadingMessages } = useQuery({
    queryKey: ["ai-conversation", activeConversationId],
    queryFn: async () => {
      if (!activeConversationId) return null
      const res = await fetch(`/api/ai-assistant/${activeConversationId}`)
      if (!res.ok) throw new Error("Failed to fetch conversation")
      return res.json()
    },
    enabled: !!activeConversationId,
  })

  const activeConversation: ConversationDetail | null = conversationDetail?.data || null

  // Sync local messages with server data
  useEffect(() => {
    if (activeConversation) {
      setLocalMessages(activeConversation.messages)
    }
  }, [activeConversation])

  // Clear local messages when switching to new chat
  useEffect(() => {
    if (!activeConversationId) {
      setLocalMessages([])
    }
  }, [activeConversationId])

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [localMessages, isSending])

  // ─── Mutations ───────────────────────────────────────

  const sendMutation = useMutation({
    mutationFn: async (payload: { message: string; conversationId?: string }) => {
      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.error || "Failed to send message")
      }
      return res.json()
    },
    onSuccess: (response) => {
      const data: SendMessageResponse = response.data

      // Replace optimistic messages with real ones
      setLocalMessages((prev) => {
        // Remove the optimistic user message (last USER message without a real ID)
        const withoutOptimistic = prev.filter((m) => m.id !== "optimistic-user")
        return [...withoutOptimistic, data.userMessage, data.assistantMessage]
      })

      // Switch to the conversation if it was newly created
      if (data.isNewConversation) {
        setActiveConversationId(data.conversationId)
      }

      // Refresh conversation list
      queryClient.invalidateQueries({ queryKey: ["ai-conversations"] })

      // Refresh conversation detail if same conversation
      if (activeConversationId === data.conversationId) {
        queryClient.invalidateQueries({ queryKey: ["ai-conversation", data.conversationId] })
      }

      setIsSending(false)
    },
    onError: (error: Error) => {
      // Remove optimistic message on error
      setLocalMessages((prev) => prev.filter((m) => m.id !== "optimistic-user"))
      setIsSending(false)
      toast.error(error.message || "Failed to send message")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/ai-assistant/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.error || "Failed to delete conversation")
      }
      return res.json()
    },
    onSuccess: (_, deletedId) => {
      if (activeConversationId === deletedId) {
        setActiveConversationId(null)
        setLocalMessages([])
      }
      queryClient.invalidateQueries({ queryKey: ["ai-conversations"] })
      toast.success("Conversation deleted")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete conversation")
    },
  })

  // ─── Handlers ────────────────────────────────────────

  const handleSend = useCallback(() => {
    const trimmed = inputValue.trim()
    if (!trimmed || isSending) return

    // Optimistically add user message
    const optimisticMessage: ChatMessage = {
      id: "optimistic-user",
      role: "USER",
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    setLocalMessages((prev) => [...prev, optimisticMessage])
    setInputValue("")
    setIsSending(true)

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
    }

    sendMutation.mutate({
      message: trimmed,
      conversationId: activeConversationId || undefined,
    })
  }, [inputValue, isSending, activeConversationId, sendMutation])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  const handleNewChat = useCallback(() => {
    setActiveConversationId(null)
    setLocalMessages([])
    setInputValue("")
    textareaRef.current?.focus()
  }, [])

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConversationId(id)
    setInputValue("")
  }, [])

  const handleSuggestionClick = useCallback(
    (message: string) => {
      setInputValue(message)
      // Auto-send after a brief delay for UX
      setTimeout(() => {
        const optimisticMessage: ChatMessage = {
          id: "optimistic-user",
          role: "USER",
          content: message,
          createdAt: new Date().toISOString(),
        }
        setLocalMessages((prev) => [...prev, optimisticMessage])
        setIsSending(true)

        sendMutation.mutate({
          message,
          conversationId: activeConversationId || undefined,
        })
      }, 50)
      setInputValue("")
    },
    [activeConversationId, sendMutation]
  )

  const handleDeleteConfirm = useCallback(() => {
    if (conversationToDelete) {
      deleteMutation.mutate(conversationToDelete)
      setDeleteDialogOpen(false)
      setConversationToDelete(null)
    }
  }, [conversationToDelete, deleteMutation])

  const handleDeleteClick = useCallback((id: string) => {
    setConversationToDelete(id)
    setDeleteDialogOpen(true)
  }, [])

  // ─── Render ──────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <PageHeader
        title="AI Assistant"
        description="Ask questions about your business operations"
      >
        <Button
          variant="outline"
          size="icon"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="md:hidden"
        >
          {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
        </Button>
      </PageHeader>

      <div className="mt-4 flex flex-1 overflow-hidden rounded-xl border bg-card ring-1 ring-foreground/10">
        {/* Sidebar - Conversation List */}
        <div
          className={cn(
            "flex w-72 flex-col border-r bg-muted/30 transition-all duration-200",
            sidebarOpen ? "translate-x-0" : "-translate-x-full absolute md:relative md:translate-x-0",
            !sidebarOpen && "md:w-0 md:overflow-hidden md:border-r-0"
          )}
        >
          {/* New Chat Button */}
          <div className="p-3">
            <Button
              className="w-full justify-start gap-2"
              onClick={handleNewChat}
            >
              <Plus className="h-4 w-4" />
              New Chat
            </Button>
          </div>

          <Separator />

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto p-2">
            {isLoadingConversations ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-1.5 rounded-lg p-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-50" />
                <p>No conversations yet</p>
                <p className="mt-1 text-xs">Start a new chat to begin</p>
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={cn(
                    "group relative flex cursor-pointer items-start gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-muted",
                    activeConversationId === conv.id && "bg-muted"
                  )}
                  onClick={() => handleSelectConversation(conv.id)}
                >
                  <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {conv.title || "Untitled"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {format(new Date(conv.lastMessageAt), "MMM d, h:mm a")}
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className="mt-0.5 rounded p-0.5 opacity-0 transition-opacity hover:bg-background group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="h-3.5 w-3.5 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" side="bottom">
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteClick(conv.id)
                        }}
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex flex-1 flex-col">
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4">
            {localMessages.length === 0 && !isLoadingMessages ? (
              // Empty state / Welcome
              <div className="flex h-full flex-col items-center justify-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                  <Sparkles className="h-8 w-8 text-primary" />
                </div>
                <div className="text-center">
                  <h2 className="text-xl font-semibold">
                    Ask me about your business operations
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    I can help you with employee data, attendance, payroll, inventory,
                    sales, cash advances, and KPI performance. All answers are based on
                    real system data.
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SUGGESTION_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      onClick={() => handleSuggestionClick(chip.message)}
                      disabled={isSending}
                      className="rounded-full border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : isLoadingMessages ? (
              <div className="space-y-4 py-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex gap-3",
                      i % 2 === 0 ? "justify-end" : "justify-start"
                    )}
                  >
                    <div className={cn("max-w-[70%] space-y-2", i % 2 === 0 ? "items-end" : "items-start")}>
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-36" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {localMessages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
                {isSending && (
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:0ms]" />
                        <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:150ms]" />
                        <div className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:300ms]" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="border-t bg-background/50 p-4">
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <div className="relative flex-1">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your business operations..."
                  rows={1}
                  disabled={isSending}
                  className={cn(
                    "flex w-full resize-none rounded-xl border border-input bg-transparent px-4 py-3 pr-12 text-sm transition-colors outline-none",
                    "placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                    "dark:bg-input/30",
                    "min-h-[44px] max-h-[120px]"
                  )}
                  style={{ fieldSizing: "content" } as React.CSSProperties}
                />
                <Button
                  size="icon-sm"
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isSending}
                  className="absolute right-2 bottom-2"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-muted-foreground">
              Responses are based on actual system data. The assistant does not invent or estimate figures.
            </p>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Conversation"
        description="Are you sure you want to delete this conversation? This action cannot be undone."
        onConfirm={handleDeleteConfirm}
        confirmText="Delete"
        variant="destructive"
        isLoading={deleteMutation.isPending}
      />
    </div>
  )
}

// ─── Message Bubble Component ────────────────────────────

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "USER"

  return (
    <div
      className={cn(
        "flex items-start gap-3",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-primary" : "bg-primary/10"
        )}
      >
        {isUser ? (
          <User className="h-4 w-4 text-primary-foreground" />
        ) : (
          <Bot className="h-4 w-4 text-primary" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "max-w-[75%] space-y-1",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isUser
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : "rounded-tl-sm bg-muted"
          )}
        >
          <MessageContent content={message.content} isUser={isUser} />
        </div>
        <p
          className={cn(
            "px-1 text-[10px] text-muted-foreground",
            isUser ? "text-right" : "text-left"
          )}
        >
          {format(new Date(message.createdAt), "h:mm a")}
        </p>
      </div>
    </div>
  )
}

// ─── Message Content Renderer ────────────────────────────

function MessageContent({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <span className="whitespace-pre-wrap">{content}</span>
  }

  // Parse assistant response into structured sections
  const lines = content.split("\n")
  const elements: React.ReactNode[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Title lines (no leading spaces, end of first line before empty line)
    if (i === 0 && line.trim() && !line.startsWith("  ")) {
      elements.push(
        <span key={i} className="block font-semibold">
          {line}
        </span>
      )
      continue
    }

    // Section headers (lines without indentation that end with colon)
    if (line.trim().endsWith(":") && !line.startsWith("  ")) {
      elements.push(
        <span key={i} className="mt-2 block font-medium">
          {line}
        </span>
      )
      continue
    }

    // List items
    if (line.trim().startsWith("- ") || line.trim().match(/^\d+\./)) {
      elements.push(
        <span key={i} className="block pl-2">
          {line.trimStart()}
        </span>
      )
      continue
    }

    // Empty lines
    if (line.trim() === "") {
      elements.push(<span key={i} className="block h-2" />)
      continue
    }

    // Regular text
    elements.push(
      <span key={i} className="block">
        {line}
      </span>
    )
  }

  return <div className="space-y-0.5">{elements}</div>
}
