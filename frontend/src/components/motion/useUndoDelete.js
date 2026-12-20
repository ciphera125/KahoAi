import { useCallback, useSyncExternalStore } from "react";
import { useToast } from "./Toasts.jsx";
import * as store from "./undoStore.js";
import { keepFocus } from "./keepFocus.js";

/** `const [hidden, remove] = useUndoDelete();` then filter rows by `!hidden.has(key)` and call
 * `remove(key, "Task deleted.", () => del(...), reload)`. */
export function useUndoDelete() {
  const toast = useToast();
  const hidden = useSyncExternalStore(store.subscribe, store.hiddenKeys);
  const remove = useCallback((key, text, send, after) => {
    keepFocus();
    store.hold(key, send);
    toast(text, false, {
      action: { label: "Undo", run: () => store.undo(key) },
      onClose: (why) => { if (why !== "action") store.commit(key).then(() => after?.(), (e) => toast(e.message, true)); },
    });
  }, [toast]);
  return [hidden, remove];
}
