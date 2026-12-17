"use client"

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMutation } from "@tanstack/react-query";
import { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { ChatSession } from "@/types/ai";
import { deleteChatSession } from "@/features/ai/chat";

export default function DeleteChatSessionDialog({
  selectedSession,
  setSelectedSession,
  refetch,
  onDeleted,
}: {
  selectedSession: ChatSession | null;
  setSelectedSession: Dispatch<SetStateAction<ChatSession | null>>;
  refetch: () => void;
  onDeleted?: (deletedId: string) => void;
}) {
  const { mutate, isPending } = useMutation({
    mutationKey: ["deleteChatSession"],
    mutationFn: (id: string) => deleteChatSession(id),
    onSuccess: (_data, deletedId) => {
      setSelectedSession(null);
      refetch();
      onDeleted?.(deletedId);
      toast.success("Chat session deleted successfully!");
    },
    onError(error) {
      toast.error(
        "Failed to delete chat session: " +
          (error instanceof Error ? error.message : String(error)),
      );
    },
  });

  return (
    <Dialog
      open={!!selectedSession}
      onOpenChange={(open) => {
        if (!open && !isPending) setSelectedSession(null);
      }}
    >
      <DialogContent className="gap-4">
        <DialogHeader className="gap-4">
          <DialogTitle>Are you sure?</DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the chat
            session {selectedSession?.title ? `"${selectedSession.title}" ` : " "}
            from the database.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setSelectedSession(null)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={() => {
              if (selectedSession) mutate(selectedSession.id);
            }}
          >
            {isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
