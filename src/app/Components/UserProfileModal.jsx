"use client";

import React from "react";
import { Avatar, Button, Modal } from "@heroui/react";
import { signOut } from "next-auth/react";

const UserProfileModal = ({ isOpen, onOpenChange, user }) => {
  const displayName = user?.name || user?.email || "User";
  const email = user?.email || "";
  const photoURL = user?.photoURL || user?.image || null;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Backdrop>
        <Modal.Container size="sm">
          <Modal.Dialog aria-label="profile-modal-title">
            <Modal.CloseTrigger onClick={() => onOpenChange(false)} />
            <Modal.Header id="profile-modal-title">
              <Modal.Heading>Profile</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                <Avatar className="h-11 w-11 shrink-0">
                  {photoURL && (
                    <Avatar.Image alt={displayName} src={photoURL} />
                  )}
                  <Avatar.Fallback className="bg-indigo-100 text-sm font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {initial}
                  </Avatar.Fallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {displayName}
                  </p>
                  {email && (
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {email}
                    </p>
                  )}
                </div>
              </div>

              <Button
                className="btn w-full bg-danger text-white"
                onPress={() => {
                  onOpenChange(false);
                  signOut({ callbackUrl: "/" });
                }}
              >
                Sign Out
              </Button>
            </Modal.Body>
            <Modal.Footer>
              <Button
                slot="close"
                color="primary"
                onPress={() => onOpenChange(false)}
              >
                Close
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default UserProfileModal;
